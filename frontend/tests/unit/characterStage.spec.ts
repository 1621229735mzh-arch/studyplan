import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import CharacterStage from '@/components/CharacterStage.vue'
import { PORTRAIT_SCENE_IDS, resolvePortraitBackdrop } from '@/characters/backgrounds'
import { autoFitSpinePlayerViewport, computeFittedViewport, scanOpaquePixelBounds } from '@/characters/framing'
import { randomPortrait, type Portrait } from '@/characters/catalog'
import type { SpinePlayer } from '@/characters/runtime'
import portraitSceneCatalog from '../fixtures/portrait-scene-catalog.json'

const mocks = vi.hoisted(() => ({ catalog: vi.fn(), runtime: vi.fn() }))
vi.mock('@/characters/catalog', async importOriginal => ({
  ...await importOriginal<typeof import('@/characters/catalog')>(), loadPortraits: mocks.catalog
}))
vi.mock('@/characters/runtime', () => ({ loadSpineRuntime: mocks.runtime }))
const portraits: Portrait[] = ['衣装一', '衣装二', '衣装三'].map((costume, i) => ({
  id: String(i), character: i < 2 ? '同一角色' : '另一角色', costume, variant: '',
  json: `${i}.json`, atlas: `${i}.atlas`, runtime: '4.1', animation: 'idle', motion: 'motion', premultipliedAlpha: true
}))
let instances: FakePlayer[]
let intersection: (entries: { isIntersecting: boolean }[]) => void
let disconnect: ReturnType<typeof vi.fn>
let frames: Map<number, FrameRequestCallback>
let frameSequence: number
class FakePlayer implements SpinePlayer {
  paused = true
  play = vi.fn(() => { this.paused = false })
  pause = vi.fn(() => { this.paused = true })
  stopRendering = vi.fn()
  drawFrame = vi.fn()
  dispose = vi.fn()
  listener?: { complete(entry: { trackIndex: number; animation: { name: string } }): void }
  animationState = {
    setAnimation: vi.fn(), addAnimation: vi.fn(),
    addListener: (listener: typeof this.listener) => { this.listener = listener }
  }
  constructor(_host: HTMLElement, public config: Record<string, unknown>) { instances.push(this) }
  loaded() { (this.config.success as (player: SpinePlayer) => void)(this) }
}
beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(Math, 'random').mockReturnValue(0)
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(false)
  instances = []
  frames = new Map()
  frameSequence = 0
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    const id = ++frameSequence
    frames.set(id, callback)
    return id
  })
  vi.stubGlobal('cancelAnimationFrame', (id: number) => { frames.delete(id) })
  disconnect = vi.fn()
  vi.stubGlobal('IntersectionObserver', class {
    constructor(callback: typeof intersection) { intersection = callback }
    observe() { intersection([{ isIntersecting: true }]) }
    disconnect = disconnect
  })
  mocks.catalog.mockResolvedValue(portraits)
  mocks.runtime.mockResolvedValue({ SpinePlayer: FakePlayer })
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

async function mountStage() {
  const wrapper = mount(CharacterStage)
  await vi.advanceTimersByTimeAsync(180)
  await flushPromises()
  return wrapper
}

function renderFrame(time: number) {
  const callbacks = [...frames.values()]
  frames.clear()
  for (const callback of callbacks) callback(time)
}

describe('动态立绘与随机切换', () => {
  it('按独立立绘均等抽取，同一角色不同服装分别可选，下一个避开当前项', () => {
    expect(randomPortrait(portraits)?.id).toBe('0')
    vi.mocked(Math.random).mockReturnValue(0.4)
    expect(randomPortrait(portraits)?.id).toBe('1')
    vi.mocked(Math.random).mockReturnValue(0.9)
    expect(randomPortrait(portraits)?.id).toBe('2')
    expect(randomPortrait(portraits, '2')?.id).not.toBe('2')
    expect(randomPortrait([portraits[0]], '0')).toEqual(portraits[0])
    expect(randomPortrait([])).toBeUndefined()
  })
  it('进入、点击下一个、切换业务页均重新抽取，并释放前一个播放器', async () => {
    const wrapper = await mountStage()
    instances[0].loaded()
    await flushPromises()
    expect(wrapper.text()).toContain('同一角色 · 衣装一')
    expect(wrapper.find('.character-stage__modes').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('技能动画')
    expect(instances[0].config.downloader).toBeUndefined()
    await wrapper.get('.character-stage__next').trigger('click')
    await flushPromises()
    expect(instances[0].dispose).toHaveBeenCalledOnce()
    instances[1].loaded()
    await flushPromises()
    expect(wrapper.text()).toContain('同一角色 · 衣装二')
    await wrapper.setProps({ refreshKey: '/plan', pageTitle: '计划' })
    await vi.advanceTimersByTimeAsync(180)
    await flushPromises()
    expect(instances[1].dispose).toHaveBeenCalledOnce()
    expect(wrapper.text()).toContain('计划 · CHARACTER')
    expect(wrapper.attributes('data-portrait-id')).toBe('0')
    wrapper.unmount()
    expect(instances[2].dispose).toHaveBeenCalledOnce()
  })
  it('切换剪影复用当前播放器和场景，换人和重新挂载后记住选择', async () => {
    const key = 'kaoyan.characterSilhouette'
    localStorage.removeItem(key)
    const wrapper = await mountStage()
    const toggle = wrapper.get<HTMLButtonElement>('.character-stage__silhouette')
    const portraitId = wrapper.attributes('data-portrait-id')
    const sceneId = wrapper.attributes('data-scene-id')
    instances[0].loaded()
    await flushPromises()
    expect(toggle.attributes('aria-pressed')).toBe('false')

    await toggle.trigger('click')
    expect(toggle.attributes('aria-pressed')).toBe('true')
    expect(wrapper.classes()).toContain('character-stage--silhouette')
    expect(wrapper.attributes('data-portrait-id')).toBe(portraitId)
    expect(wrapper.attributes('data-scene-id')).toBe(sceneId)
    expect(instances).toHaveLength(1)
    expect(instances[0].dispose).not.toHaveBeenCalled()
    await wrapper.get('[data-testid="character-player"]').trigger('click')
    expect(instances[0].animationState.setAnimation).toHaveBeenCalledWith(0, 'motion', false)

    await wrapper.get('.character-stage__next').trigger('click')
    await flushPromises()
    expect(wrapper.attributes('data-portrait-id')).not.toBe(portraitId)
    expect(toggle.attributes('aria-pressed')).toBe('true')
    wrapper.unmount()

    const reopened = await mountStage()
    const reopenedToggle = reopened.get('.character-stage__silhouette')
    expect(reopenedToggle.attributes('aria-pressed')).toBe('true')
    await reopenedToggle.trigger('click')
    expect(reopened.classes()).not.toContain('character-stage--silhouette')
    expect(localStorage.getItem(key)).toBe('0')
    reopened.unmount()
    localStorage.removeItem(key)
  })
  it('五秒触发动作，完成后回到待机；不可见暂停，恢复可见重新计时', async () => {
    const wrapper = await mountStage()
    const player = instances[0]
    player.loaded()
    await flushPromises()
    await vi.advanceTimersByTimeAsync(5000)
    expect(player.animationState.setAnimation).toHaveBeenCalledWith(0, 'motion', false)
    expect(player.animationState.addAnimation).toHaveBeenCalledWith(0, 'idle', true, 0)
    player.listener!.complete({ trackIndex: 0, animation: { name: 'motion' } })
    intersection([{ isIntersecting: false }])
    await vi.advanceTimersByTimeAsync(15000)
    expect(player.pause).toHaveBeenCalledOnce()
    expect(player.animationState.setAnimation).toHaveBeenCalledTimes(1)
    intersection([{ isIntersecting: true }])
    await vi.advanceTimersByTimeAsync(5000)
    expect(player.animationState.setAnimation).toHaveBeenCalledTimes(2)
    wrapper.unmount()
    expect(disconnect).toHaveBeenCalledOnce()
    expect(vi.getTimerCount()).toBe(0)
  })
  it('后台页暂停，卸载后移除事件监听且不再播放', async () => {
    const wrapper = await mountStage()
    instances[0].loaded()
    await flushPromises()
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
    document.dispatchEvent(new Event('visibilitychange'))
    expect(instances[0].pause).toHaveBeenCalledOnce()
    wrapper.unmount()
    document.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(20000)
    expect(instances[0].pause).toHaveBeenCalledOnce()
    expect(instances[0].dispose).toHaveBeenCalledOnce()
    expect(instances[0].animationState.setAnimation).not.toHaveBeenCalled()
  })
  it('快速切换和卸载期间迟到的加载回调不会复活旧播放器', async () => {
    const wrapper = await mountStage()
    const old = instances[0]
    await wrapper.get('.character-stage__next').trigger('click')
    await flushPromises()
    old.loaded()
    expect(old.play).not.toHaveBeenCalled()
    expect(old.dispose).toHaveBeenCalledOnce()
    const latest = instances[1]
    wrapper.unmount()
    latest.loaded()
    expect(latest.play).not.toHaveBeenCalled()
    expect(latest.dispose).toHaveBeenCalledOnce()
  })
  it('目录加载失败可重试，不留下失效的动作定时器', async () => {
    mocks.catalog.mockRejectedValueOnce(new Error('offline'))
    const wrapper = await mountStage()
    expect(wrapper.text()).toContain('立绘暂时无法显示')
    await wrapper.get('.character-stage__next').trigger('click')
    await flushPromises()
    instances[0].loaded()
    await flushPromises()
    expect(wrapper.get('[data-testid="character-player"]').attributes('data-ready')).toBe('true')
    wrapper.unmount()
  })
  it('独立背景层按立绘动态匹配场景，与人物立绘分层解耦', async () => {
    mocks.catalog.mockResolvedValueOnce([
      { ...portraits[0], id: 'e0c23ea74844db57eba8', character: '悠丝缇亚', costume: '血之贪食者' },
      portraits[1]
    ])
    const wrapper = await mountStage()
    expect(wrapper.attributes('data-scene-id')).toBe('gothic-cathedral')
    expect(wrapper.get('img.character-stage__bg').attributes('src')).toBeTruthy()
    await wrapper.get('.character-stage__next').trigger('click')
    await flushPromises()
    expect(wrapper.attributes('data-scene-id')).toBe('classic-canvas')
    wrapper.unmount()
  })
  it('聚焦模式不启动隐藏立绘，恢复后绘制，并合并快速切页', async () => {
    const wrapper = mount(CharacterStage, { props: { active: false } })
    await vi.advanceTimersByTimeAsync(1000)
    expect(instances).toHaveLength(0)
    await wrapper.setProps({ active: true })
    await vi.advanceTimersByTimeAsync(100)
    await wrapper.setProps({ refreshKey: '/plan' })
    await vi.advanceTimersByTimeAsync(100)
    await wrapper.setProps({ refreshKey: '/learning' })
    await vi.advanceTimersByTimeAsync(180)
    expect(instances).toHaveLength(1)

    const player = instances[0]
    expect(player.stopRendering).toHaveBeenCalledOnce()
    player.loaded()
    await flushPromises()
    for (let frame = 0; frame < 60; frame++) renderFrame(frame * 1000 / 60)
    expect(player.drawFrame).toHaveBeenCalledTimes(30)
    await wrapper.setProps({ active: false })
    expect(frames.size).toBe(0)
    expect(player.pause).toHaveBeenCalledOnce()
    await wrapper.setProps({ active: true })
    expect(frames.size).toBe(1)
    expect(instances).toHaveLength(1)
    wrapper.unmount()
    expect(frames.size).toBe(0)
  })
  const sceneCatalogs = [{ name: '仓库目录夹具', catalog: portraitSceneCatalog }]
  if (process.env.PORTRAIT_CATALOG_PATH) {
    const raw = JSON.parse(readFileSync(resolve(process.env.PORTRAIT_CATALOG_PATH), 'utf-8')) as { entries: typeof portraitSceneCatalog }
    sceneCatalogs.push({ name: '实际生成目录', catalog: raw.entries })
  }
  it.each(sceneCatalogs)('$name 的 208 套立绘全部命中主题场景，且保留兜底', ({ catalog }) => {
    expect(catalog).toHaveLength(208)

    const counts = new Map<string, number>()
    const unmapped: string[] = []
    for (const item of catalog) {
      const backdrop = resolvePortraitBackdrop(item)
      expect(backdrop.url).toBeTruthy()
      expect(backdrop.fallbackUrl).toBeTruthy()
      if (backdrop.id === 'classic-canvas') {
        unmapped.push(`${item.id} ${item.character}·${item.costume}`)
      }
      counts.set(backdrop.id, (counts.get(backdrop.id) ?? 0) + 1)
    }

    expect(unmapped).toEqual([])
    for (const sceneId of PORTRAIT_SCENE_IDS) {
      expect(counts.get(sceneId) ?? 0).toBeGreaterThan(0)
    }

    expect(resolvePortraitBackdrop(undefined).id).toBe('classic-canvas')
    expect(resolvePortraitBackdrop(catalog.find(p => p.id === 'e0c23ea74844db57eba8')).id).toBe('gothic-cathedral')
    expect(resolvePortraitBackdrop(catalog.find(p => p.id === 'd856f8e33f07e629df87')).id).toBe('seaside-sunset')
    expect(resolvePortraitBackdrop(catalog.find(p => p.id === '54018cccb32cb2a5e3d0')).id).toBe('modern-noir')
    expect(resolvePortraitBackdrop(catalog.find(p => p.id === '25121bcd51562d7f0b97')).id).toBe('academy-corridor')
    expect(resolvePortraitBackdrop(catalog.find(p => p.id === 'd8f841d7a18042873017')).id).toBe('oriental-shrine')
    expect(resolvePortraitBackdrop(catalog.find(p => p.id === '653e751f921a0bed9ae9')).id).toBe('royal-sanctuary')
  })
  it('按实际可见像素包围盒反算居中适配视口，并兼容无 WebGL 环境', () => {
    const w = 100
    const h = 200
    const pixels = new Uint8Array(w * h * 4)
    // 模拟偏左偏上的可见人物像素块：x=[10..50], y=[90..170]
    for (let y = 90; y <= 170; y++) {
      for (let x = 10; x <= 50; x++) {
        pixels[(y * w + x) * 4 + 3] = 255
      }
    }
    const bounds = scanOpaquePixelBounds(pixels, w, h)
    expect(bounds).not.toBeNull()
    expect(bounds!.minX).toBeLessThanOrEqual(10)
    expect(bounds!.maxX).toBeGreaterThanOrEqual(50)
    expect(bounds!.minY).toBeLessThanOrEqual(90)
    expect(bounds!.maxY).toBeGreaterThanOrEqual(170)

    const vp = computeFittedViewport({ minX: 10, maxX: 49, minY: 90, maxY: 169 }, { x: 0, y: 0, zoom: 2 }, w, h)
    expect(vp).not.toBeNull()
    expect(vp!.x).toBe(-80)
    expect(vp!.y).toBe(-20)
    expect(vp!.width).toBe(80)
    expect(vp!.height).toBe(160)
    // 居中验证：世界中心 = (x + width/2, y + height/2) = (-40, 60)
    expect(vp!.x + vp!.width / 2).toBe(-40)
    expect(vp!.y + vp!.height / 2).toBe(60)
    // FakePlayer 无 WebGL 上下文时安全跳过不抛错
    const fake = new FakePlayer(document.createElement('div'), {})
    expect(autoFitSpinePlayerViewport(fake)).toBe(false)

    // 模拟 SpinePlayer 真实加载态：previousViewport 初始为空对象 {}，autoFit 必须先清空它再绘制测算
    const currentViewport: Record<string, number> = { x: -400, y: -600, width: 800, height: 1000, padLeft: 96, padRight: 96, padTop: 120, padBottom: 120 }
    const drawnPreviousStates: unknown[] = []
    const mockCanvas = { width: w, height: h } as HTMLCanvasElement
    const mockPlayer = {
      paused: false,
      play: vi.fn(),
      pause: vi.fn(),
      dispose: vi.fn(),
      canvas: mockCanvas,
      context: {
        gl: {
          RGBA: 6408,
          UNSIGNED_BYTE: 5121,
          readPixels: (_x: number, _y: number, _w: number, _h: number, _f: number, _t: number, out: Uint8Array) => {
            out.set(pixels)
          }
        } as unknown as WebGLRenderingContext
      },
      sceneRenderer: { camera: { position: { x: 0, y: 0 }, zoom: 2 } },
      currentViewport,
      previousViewport: {},
      config: { viewport: { ...currentViewport } },
      drawFrame: vi.fn(function (this: { previousViewport?: unknown }) {
        drawnPreviousStates.push(this.previousViewport)
      }),
      animationState: fake.animationState
    }
    expect(autoFitSpinePlayerViewport(mockPlayer)).toBe(true)
    expect(drawnPreviousStates).toEqual([undefined, undefined])
    expect(mockPlayer.drawFrame).toHaveBeenCalledTimes(2)
    expect(currentViewport.width).toBeLessThan(100)
    expect(currentViewport.height).toBeLessThan(180)
  })
})
