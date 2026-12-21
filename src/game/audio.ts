export type SfxName =
  | "click"
  | "swap"
  | "match"
  | "combo"
  | "place"
  | "tile"
  | "coin"
  | "star"
  | "jump"
  | "dodge"
  | "hit"
  | "bad"
  | "over"
  | "win";

class AudioBus {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicOn = true;
  private sfxOn = true;
  private timer: ReturnType<typeof setInterval> | null = null;
  private step = 0;
  private nextAt = 0;
  private noiseBuf: AudioBuffer | null = null;

  unlock() {
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    if (!this.ctx) {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.master.gain.value = 0.9;
      this.musicGain.gain.value = 0;
      this.sfxGain.gain.value = this.sfxOn ? 0.85 : 0;
      this.musicGain.connect(this.master);
      this.sfxGain.connect(this.master);
      this.master.connect(this.ctx.destination);
      const n = this.ctx.sampleRate * 1;
      this.noiseBuf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < n; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }

  private visBound = false;

  bindVisibility() {
    if (this.visBound || typeof document === "undefined") return;
    this.visBound = true;
    document.addEventListener("visibilitychange", () => {
      if (!this.ctx || !this.musicGain) return;
      if (document.hidden) {
        this.musicGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.03);
        return;
      }
      void this.ctx.resume();
      if (this.musicOn) this.musicGain.gain.setTargetAtTime(0.16, this.ctx.currentTime, 0.05);
    });
  }
  setMusic(on: boolean) {
    this.musicOn = on;
    if (!this.ctx) return;
    this.applyMusic(on);
  }

  setSfx(on: boolean) {
    this.sfxOn = on;
    if (!this.ctx || !this.sfxGain) return;
    this.sfxGain.gain.setTargetAtTime(on ? 0.85 : 0, this.ctx.currentTime, 0.02);
  }

  private applyMusic(on: boolean) {
    if (!this.ctx || !this.musicGain) return;
    this.musicGain.gain.setTargetAtTime(on ? 0.16 : 0, this.ctx.currentTime, 0.04);
    if (on) this.ensureLoop();
    else this.stopLoop();
  }

  private ensureLoop() {
    if (!this.ctx || this.timer) return;
    this.nextAt = this.ctx.currentTime + 0.06;
    this.timer = setInterval(() => this.pump(), 90);
  }

  private stopLoop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  private pump() {
    if (!this.ctx || !this.musicGain || !this.musicOn) {
      this.stopLoop();
      return;
    }
    const horizon = this.ctx.currentTime + 0.4;
    while (this.nextAt < horizon) {
      this.schedule(this.nextAt, this.step);
      this.step = (this.step + 1) % 16;
      this.nextAt += 0.26;
    }
  }

  private schedule(when: number, step: number) {
    if (!this.ctx || !this.musicGain) return;
    const bass = [110, 0, 110, 0, 82.41, 0, 98, 0, 110, 0, 87.31, 0, 82.41, 0, 73.42, 0];
    const lead = [440, 523.25, 392, 493.88, 329.63, 392, 440, 349.23, 523.25, 440, 392, 329.63, 493.88, 392, 349.23, 329.63];
    const b = bass[step];
    if (b) this.voice(when, b, 0.24, "sine", 0.22, this.musicGain);
    if (step % 2 === 0) this.voice(when, lead[step], 0.18, "triangle", 0.07, this.musicGain);
    if (step % 4 === 0) this.voice(when, lead[step] * 2, 0.1, "sine", 0.03, this.musicGain);
  }

  private voice(
    when: number,
    freq: number,
    dur: number,
    type: OscillatorType,
    gain: number,
    dest: AudioNode,
    slide?: number,
  ) {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, when);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, slide), when + dur);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(gain, when + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    o.connect(g);
    g.connect(dest);
    o.start(when);
    o.stop(when + dur + 0.02);
    o.onended = () => {
      o.disconnect();
      g.disconnect();
    };
  }

  private burst(dur: number, gain: number, hp: number) {
    if (!this.ctx || !this.sfxGain || !this.noiseBuf || !this.sfxOn) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = hp;
    const g = this.ctx.createGain();
    const t = this.ctx.currentTime;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    const offset = Math.random() * 0.4;
    src.start(t, offset, dur);
    src.stop(t + dur);
    src.onended = () => {
      src.disconnect();
      filter.disconnect();
      g.disconnect();
    };
  }

  play(name: SfxName) {
    if (!this.sfxOn || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const blip = (freq: number, dur: number, type: OscillatorType, gain: number, slide?: number) => {
      this.voice(now, freq, dur, type, gain, this.sfxGain as GainNode, slide);
    };
    switch (name) {
      case "click":
        blip(740, 0.05, "sine", 0.08, 520);
        break;
      case "swap":
        blip(300, 0.08, "sine", 0.1, 420);
        break;
      case "match":
        blip(523.25, 0.12, "triangle", 0.12);
        blip(784, 0.14, "triangle", 0.08);
        break;
      case "combo":
        blip(660, 0.08, "square", 0.05);
        blip(880, 0.12, "triangle", 0.1);
        blip(1174, 0.16, "sine", 0.06);
        break;
      case "place":
        blip(196, 0.09, "square", 0.06, 90);
        this.burst(0.05, 0.08, 400);
        break;
      case "tile":
        blip(640, 0.07, "sine", 0.09, 880);
        break;
      case "coin":
        blip(988, 0.07, "sine", 0.1);
        blip(1318, 0.12, "triangle", 0.08);
        break;
      case "star":
        blip(880, 0.06, "triangle", 0.08);
        blip(1174, 0.08, "triangle", 0.08);
        blip(1568, 0.14, "sine", 0.07);
        break;
      case "jump":
        blip(220, 0.14, "sawtooth", 0.05, 720);
        this.burst(0.08, 0.05, 1800);
        break;
      case "dodge":
        blip(520, 0.09, "sine", 0.06, 900);
        break;
      case "hit":
        blip(140, 0.22, "square", 0.1, 50);
        this.burst(0.18, 0.16, 300);
        break;
      case "bad":
        blip(160, 0.1, "square", 0.06, 90);
        break;
      case "over":
        blip(392, 0.16, "triangle", 0.1, 294);
        blip(294, 0.18, "triangle", 0.09, 196);
        blip(196, 0.28, "sine", 0.1, 110);
        break;
      case "win":
        blip(523.25, 0.1, "triangle", 0.1);
        blip(659.25, 0.12, "triangle", 0.09);
        blip(784, 0.14, "triangle", 0.09);
        blip(1046.5, 0.22, "sine", 0.08);
        break;
      default:
        break;
    }
  }
}

export const audio = new AudioBus();
