import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import SidebarChrono from '@/components/SidebarChrono.vue'

describe('SidebarChrono', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-03T09:00:00Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('默认展示 25:00 番茄专注，启动后按真实经过时间倒计时并支持暂停与重置', async () => {
    const wrapper = mount(SidebarChrono)
    expect(wrapper.get('.sidebar-chrono__time').text()).toBe('25:00')
    expect(wrapper.get('.sidebar-chrono__mode').text()).toBe('番茄专注')

    await wrapper.get('.sidebar-chrono__btn--primary').trigger('click')
    expect(wrapper.get('.sidebar-chrono__btn--primary').text()).toContain('暂停')

    await vi.advanceTimersByTimeAsync(65_000)
    expect(wrapper.get('.sidebar-chrono__time').text()).toBe('23:55')

    await wrapper.get('.sidebar-chrono__btn--primary').trigger('click')
    await vi.advanceTimersByTimeAsync(30_000)
    expect(wrapper.get('.sidebar-chrono__time').text()).toBe('23:55')

    const buttons = wrapper.findAll('.sidebar-chrono__controls button')
    await buttons[1].trigger('click')
    expect(wrapper.get('.sidebar-chrono__time').text()).toBe('25:00')
    wrapper.unmount()
  })

  it('番茄倒计时归零后自动停止并显示圆满状态', async () => {
    const wrapper = mount(SidebarChrono)
    await wrapper.get('.sidebar-chrono__dial').trigger('click')
    await vi.advanceTimersByTimeAsync(25 * 60 * 1000 + 500)

    expect(wrapper.get('.sidebar-chrono__time').text()).toBe('00:00')
    expect(wrapper.get('.sidebar-chrono__mode').text()).toBe('专注圆满')
    expect(vi.getTimerCount()).toBe(0)
    wrapper.unmount()
  })

  it('支持切换正计时并在卸载时清理定时器', async () => {
    const wrapper = mount(SidebarChrono)
    const buttons = wrapper.findAll('.sidebar-chrono__controls button')
    await buttons[2].trigger('click')

    expect(wrapper.get('.sidebar-chrono__time').text()).toBe('00:00')
    expect(wrapper.get('.sidebar-chrono__mode').text()).toBe('正向计时')

    await buttons[0].trigger('click')
    await vi.advanceTimersByTimeAsync(125_000)
    expect(wrapper.get('.sidebar-chrono__time').text()).toBe('02:05')

    wrapper.unmount()
    expect(vi.getTimerCount()).toBe(0)
  })
})
