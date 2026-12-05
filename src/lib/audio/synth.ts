import { midiFreq } from "@/lib/music/notes"

interface Voice {
  oscs: OscillatorNode[]
  gain: GainNode
}

/**
 * Small piano-ish synth on top of Web Audio: a harmonic-rich periodic wave,
 * a lowpass that closes over time and an exponential decay.
 */
class Synth {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private wave: PeriodicWave | null = null
  private voices = new Map<number, Voice>()
  private scheduled = new Set<Voice>()
  private sustained = new Set<number>()
  private pedal = false
  private volume = 0.7

  private ensure() {
    if (!this.ctx) {
      const ctx = new AudioContext({ latencyHint: "interactive" })
      const comp = ctx.createDynamicsCompressor()
      comp.threshold.value = -14
      comp.ratio.value = 4
      const master = ctx.createGain()
      master.gain.value = this.volume
      master.connect(comp).connect(ctx.destination)
      const n = 12
      const real = new Float32Array(n)
      const imag = new Float32Array(n)
      const amps = [0, 1, 0.55, 0.32, 0.22, 0.12, 0.09, 0.05, 0.035, 0.02, 0.015, 0.01]
      for (let i = 1; i < n; i++) imag[i] = amps[i]
      this.wave = ctx.createPeriodicWave(real, imag)
      this.ctx = ctx
      this.master = master
    }
    if (this.ctx.state === "suspended") void this.ctx.resume()
    return this.ctx
  }

  /** Call from a user gesture to unlock audio. */
  unlock() {
    this.ensure()
  }

  setVolume(v: number) {
    this.volume = v
    if (this.master && this.ctx)
      this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.02)
  }

  noteOn(midi: number, velocity = 0.7) {
    const ctx = this.ensure()
    this.kill(midi, 0.02)
    this.sustained.delete(midi)
    const voice = this.voice(midi, ctx.currentTime, velocity)
    if (!voice) return
    voice.oscs[0].onended = () => {
      if (this.voices.get(midi) === voice) this.voices.delete(midi)
      voice.gain.disconnect()
    }
    this.voices.set(midi, voice)
  }

  /** Builds one voice that starts at time t (AudioContext time). */
  private voice(midi: number, t: number, velocity: number): Voice | null {
    const ctx = this.ctx
    if (!ctx || !this.master || !this.wave) return null
    const f = midiFreq(midi)
    const vel = Math.max(0.08, Math.min(1, velocity))

    const gain = ctx.createGain()
    const filter = ctx.createBiquadFilter()
    filter.type = "lowpass"
    filter.Q.value = 0.6
    const bright = Math.min(16000, f * (6 + vel * 10))
    filter.frequency.setValueAtTime(bright, t)
    filter.frequency.setTargetAtTime(Math.max(f * 2, 500), t + 0.02, 0.6)

    const peak = 0.22 * vel ** 1.3
    // lower notes ring longer
    const decay = 0.9 + Math.max(0, (96 - midi) / 30)
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(peak, t + 0.006)
    gain.gain.setTargetAtTime(peak * 0.35, t + 0.01, 0.25)
    gain.gain.setTargetAtTime(0.0001, t + 0.4, decay)

    const osc = ctx.createOscillator()
    osc.setPeriodicWave(this.wave)
    osc.frequency.value = f
    const osc2 = ctx.createOscillator()
    osc2.type = "sine"
    osc2.frequency.value = f
    osc2.detune.value = 4
    const g2 = ctx.createGain()
    g2.gain.value = 0.35
    osc.connect(filter)
    osc2.connect(g2).connect(filter)
    filter.connect(gain).connect(this.master)
    osc.start(t)
    osc2.start(t)
    const stopAt = t + decay * 6 + 1
    osc.stop(stopAt)
    osc2.stop(stopAt)
    return { oscs: [osc, osc2], gain }
  }

  /** AudioContext clock, in seconds. */
  now() {
    return this.ensure().currentTime
  }

  /** How long after its scheduled time a sound actually leaves the speakers, in seconds. */
  latency() {
    const ctx = this.ensure()
    return ctx.outputLatency || ctx.baseLatency || 0
  }

  /** A metronome tick at time t (AudioContext time); the first beat of the bar is higher. */
  click(t: number, accent = false) {
    const ctx = this.ensure()
    if (!this.master) return
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = "triangle"
    osc.frequency.value = accent ? 1760 : 1320
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(accent ? 0.32 : 0.2, t + 0.002)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.06)
    osc.connect(gain).connect(this.master)
    osc.start(t)
    osc.stop(t + 0.08)
    const v: Voice = { oscs: [osc], gain }
    this.scheduled.add(v)
    osc.onended = () => {
      this.scheduled.delete(v)
      gain.disconnect()
    }
  }

  /**
   * Schedules notes ahead of time (seconds from `start`, an AudioContext time).
   * Used to play melodies back in rhythm; stopScheduled() cuts them.
   */
  schedule(notes: { at: number; dur: number; midi: number; velocity?: number }[], start = this.now() + 0.08) {
    this.ensure()
    for (const n of notes) {
      const t = start + n.at
      const v = this.voice(n.midi, t, n.velocity ?? 0.6)
      if (!v) continue
      const end = t + Math.max(0.08, n.dur)
      v.gain.gain.cancelScheduledValues(end)
      v.gain.gain.setTargetAtTime(0.0001, end, 0.07)
      v.oscs.forEach((o) => o.stop(end + 0.6))
      this.scheduled.add(v)
      v.oscs[0].onended = () => {
        this.scheduled.delete(v)
        v.gain.disconnect()
      }
    }
    return start
  }

  stopScheduled() {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    for (const v of this.scheduled) {
      v.gain.gain.cancelScheduledValues(t)
      v.gain.gain.setTargetAtTime(0.0001, t, 0.03)
      v.oscs.forEach((o) => {
        try {
          o.stop(t + 0.2)
        } catch {
          /* already stopped */
        }
      })
    }
    this.scheduled.clear()
  }

  noteOff(midi: number) {
    if (this.pedal) {
      this.sustained.add(midi)
      return
    }
    this.kill(midi, 0.12)
  }

  setSustain(on: boolean) {
    this.pedal = on
    if (!on) {
      for (const m of this.sustained) this.kill(m, 0.2)
      this.sustained.clear()
    }
  }

  allOff() {
    for (const m of [...this.voices.keys()]) this.kill(m, 0.05)
    this.sustained.clear()
  }

  /** Plays a list of notes, optionally arpeggiated. */
  playNotes(notes: number[], opts: { arpeggio?: number; duration?: number } = {}) {
    const { arpeggio = 0, duration = 1.2 } = opts
    notes.forEach((n, i) => {
      window.setTimeout(() => {
        this.noteOn(n, 0.65)
        window.setTimeout(() => this.kill(n, 0.25), duration * 1000)
      }, i * arpeggio * 1000)
    })
  }

  private kill(midi: number, release: number) {
    const v = this.voices.get(midi)
    if (!v || !this.ctx) return
    const t = this.ctx.currentTime
    v.gain.gain.cancelScheduledValues(t)
    v.gain.gain.setValueAtTime(Math.max(v.gain.gain.value, 0.0001), t)
    v.gain.gain.setTargetAtTime(0.0001, t, release / 3)
    v.oscs.forEach((o) => {
      try {
        o.stop(t + release * 2 + 0.05)
      } catch {
        /* already stopped */
      }
    })
    this.voices.delete(midi)
  }
}

export const synth = new Synth()
