import { ref } from 'vue'

const STORAGE_KEY = 'kaoyan-sound-enabled'

function readSaved(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

const soundEnabled = ref<boolean>(readSaved())
let audioCtx: AudioContext | null = null

function getAudioContext(): AudioContext | null {
  if (!soundEnabled.value || typeof window === 'undefined') return null
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  if (!audioCtx) {
    try {
      audioCtx = new Ctor()
    } catch {
      return null
    }
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {})
  }
  return audioCtx
}

/** 极轻柔羊皮纸翻页声（用于切页/切换章节） */
export function playPageRustle(): void {
  const ctx = getAudioContext()
  if (!ctx) return
  try {
    const duration = 0.085
    const length = Math.floor(ctx.sampleRate * duration)
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < length; i++) {
      const env = Math.sin((i / length) * Math.PI)
      data[i] = (Math.random() * 2 - 1) * env * 0.18
    }
    const source = ctx.createBufferSource()
    source.buffer = buffer
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(1650, ctx.currentTime)
    filter.Q.setValueAtTime(1.4, ctx.currentTime)
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.06, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration)
    source.connect(filter).connect(gain).connect(ctx.destination)
    source.start()
  } catch {
    // 忽略受限环境音频异常
  }
}

/** 轻脆古铜轻叩声（用于任务分类切换） */
export function playBronzeTap(): void {
  const ctx = getAudioContext()
  if (!ctx) return
  try {
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(520, now)
    osc.frequency.exponentialRampToValueAtTime(290, now + 0.055)
    gain.gain.setValueAtTime(0.045, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06)
    osc.connect(gain).connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.065)
  } catch {
    // 忽略受限环境音频异常
  }
}

/** 火漆落印低鸣（用于任务打卡完成） */
export function playWaxSeal(): void {
  const ctx = getAudioContext()
  if (!ctx) return
  try {
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const chime = ctx.createOscillator()
    const gain = ctx.createGain()
    const chimeGain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(175, now)
    osc.frequency.exponentialRampToValueAtTime(92, now + 0.14)
    gain.gain.setValueAtTime(0.07, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16)
    osc.connect(gain).connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.17)

    chime.type = 'sine'
    chime.frequency.setValueAtTime(660, now + 0.03)
    chimeGain.gain.setValueAtTime(0.025, now + 0.03)
    chimeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22)
    chime.connect(chimeGain).connect(ctx.destination)
    chime.start(now + 0.03)
    chime.stop(now + 0.23)
  } catch {
    // 忽略受限环境音频异常
  }
}

/** 艾尔登风格低频古铜圣咏和弦（用于今日全部任务达成 100% 圆满时） */
export function playFulfilledChord(): void {
  const ctx = getAudioContext()
  if (!ctx) return
  try {
    const now = ctx.currentTime
    const notes: Array<{ freq: number; type: OscillatorType; peak: number; end: number }> = [
      { freq: 73.42, type: 'triangle', peak: 0.065, end: 1.8 },
      { freq: 110.0, type: 'sine', peak: 0.055, end: 1.7 },
      { freq: 146.83, type: 'sine', peak: 0.045, end: 1.55 },
      { freq: 293.66, type: 'triangle', peak: 0.022, end: 1.25 },
      { freq: 440.0, type: 'sine', peak: 0.015, end: 1.1 }
    ]
    for (const n of notes) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = n.type
      osc.frequency.setValueAtTime(n.freq, now)
      gain.gain.setValueAtTime(0.0001, now)
      gain.gain.linearRampToValueAtTime(n.peak, now + 0.22)
      gain.gain.exponentialRampToValueAtTime(0.0008, now + n.end)
      osc.connect(gain).connect(ctx.destination)
      osc.start(now)
      osc.stop(now + n.end + 0.05)
    }
  } catch {
    // 忽略受限环境音频异常
  }
}

export function useTactileSound() {
  function toggleSound(): void {
    soundEnabled.value = !soundEnabled.value
    try {
      localStorage.setItem(STORAGE_KEY, soundEnabled.value ? '1' : '0')
    } catch {
      // 忽略私密模式存储限制
    }
    if (soundEnabled.value) {
      playBronzeTap()
    }
  }

  return {
    soundEnabled,
    toggleSound
  }
}
