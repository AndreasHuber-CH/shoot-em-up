/**
 * Synthesized sound effects (Web Audio API, no asset files).
 *
 * Building blocks:
 *  - tone():  detunable oscillator(s) sweeping in pitch, optionally through a sweeping filter
 *  - noise(): white or brown (deep, rumbly) noise through a sweeping filter
 * Both can add saturation ("drive") for grit and send to a shared reverb for weight/space.
 *
 * Mix management, so many enemies don't turn into mush:
 *  - per-type density limits: only N copies per time window, each extra copy quieter
 *  - two buses: "detail" (shots, hits) ducks under "impact" (explosions, player hit)
 *  - a compressor on the output as the final safety net
 *
 * Phones get a lighter version (see `lite`): the audio thread has far less headroom there.
 */
import { releaseWhenDone } from './voices';

export type SoundType =
  | 'playerShot'
  | 'enemyShot'
  | 'spreadShot'
  | 'hit'
  | 'explosionSmall'
  | 'pop'
  | 'explosionBig'
  | 'playerHit'
  | 'gameOver'
  | 'victory'
  | 'start'
  | 'levelUp'
  | 'powerUp'
  | 'shieldBreak'
  | 'pause'
  | 'bossWarning'
  | 'charge'
  | 'armor';

/** How many copies of a sound may start within `window` seconds. */
const DENSITY: Partial<Record<SoundType, { max: number; window: number }>> = {
  playerShot: { max: 3, window: 0.25 },
  enemyShot: { max: 2, window: 0.3 },
  spreadShot: { max: 2, window: 0.4 },
  hit: { max: 2, window: 0.15 },
  armor: { max: 2, window: 0.15 },
  charge: { max: 2, window: 0.3 },
  explosionSmall: { max: 3, window: 0.3 },
  pop: { max: 2, window: 0.15 },
  explosionBig: { max: 2, window: 0.6 },
};

/** Sounds on the impact bus; everything else goes on the detail bus, which ducks under these. */
const IMPACT = new Set<SoundType>(['explosionSmall', 'pop', 'explosionBig', 'playerHit', 'gameOver']);
/** These also duck the detail bus while they play. */
const DUCKING = new Set<SoundType>(['explosionBig', 'playerHit']);

interface Common {
  dur: number;
  gain: number;
  delay?: number;
  attack?: number;
  /**
   * Seconds to stay at full level after the attack, then decay naturally until `dur`.
   * Without it the sound collapses right after the attack, which reads as a "pop".
   */
  hold?: number;
  /** Saturation amount, 0 = clean. */
  drive?: number;
  /** Reverb send level, 0..1. */
  wet?: number;
}

interface ToneOpts extends Common {
  wave: OscillatorType;
  f0: number;
  f1: number;
  /** Detune in cents; > 0 adds a second, detuned oscillator for a thicker sound. */
  detune?: number;
  filter?: { type: BiquadFilterType; f0: number; f1: number; q?: number };
}

interface NoiseOpts extends Common {
  color?: 'white' | 'brown';
  filter: BiquadFilterType;
  f0: number;
  f1: number;
  q?: number;
}

/** The output of one play() call, shared by all its voices. */
interface Output {
  node: GainNode;
  pan: StereoPannerNode;
  voices: number;
}

const vary = (amount: number) => 1 + (Math.random() * 2 - 1) * amount;

class Sfx {
  muted = false;
  /** Effects volume as a gain factor (1 = as designed). Scales the reverb send too. */
  volume = 1;
  private masterGain = 1;
  private master?: GainNode;

  /** Phone or tablet: shorter reverb, fewer crackles, bigger audio buffer. */
  private readonly lite = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;

  private ctx?: AudioContext;
  private impactBus?: GainNode;
  private detailBus?: GainNode;
  private reverbSend?: GainNode;
  private musicBus?: GainNode;
  private white?: AudioBuffer;
  private brown?: AudioBuffer;
  private driveCurve?: Float32Array<ArrayBuffer>;
  private recent = new Map<SoundType, number[]>();
  /** Density level of the sound currently being built; also scales its reverb send. */
  private level = 1;

  /** The shared audio graph for the music engine; undefined until unlock() was called. */
  get graph() {
    if (!this.ctx) return undefined;
    return { ctx: this.ctx, music: this.musicBus!, reverb: this.reverbSend! };
  }

  /** Shut the audio context down (used when the module is hot-reloaded). */
  dispose() {
    void this.ctx?.close();
    this.ctx = undefined;
  }

  /** Overall volume (effects and music) as a gain factor, 1 = as designed. */
  setMasterVolume(gain: number) {
    this.masterGain = gain;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(0.7 * gain, this.ctx.currentTime, 0.05);
  }

  /** Browsers only allow audio after a user gesture: call this from a key/click handler. */
  unlock() {
    if (!this.ctx) this.build();
    if (this.ctx!.state === 'suspended') void this.ctx!.resume();
  }

  /** Stop all audio output while the game is in the background, and continue where it was after that. */
  setActive(on: boolean) {
    // Not looking at ctx.state here: it lags behind when these follow each other quickly.
    if (on) void this.ctx?.resume();
    else void this.ctx?.suspend();
  }

  /** @param x world X position, used for stereo panning. */
  play(type: SoundType, x = 0) {
    const ctx = this.ctx;
    if (!ctx || this.muted || this.volume <= 0 || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    // Density limit: drop if too many recent copies, otherwise play quieter the busier it is.
    let level = 1;
    const limit = DENSITY[type];
    if (limit) {
      const times = (this.recent.get(type) ?? []).filter((t) => now - t < limit.window);
      if (times.length >= limit.max) return;
      level = 1 / Math.sqrt(1 + times.length);
      times.push(now);
      this.recent.set(type, times);
    }

    if (DUCKING.has(type)) this.duck(now);

    this.level = level * this.volume;
    const gain = ctx.createGain();
    gain.gain.value = this.level;
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.max(-0.6, Math.min(0.6, x / 14));
    gain.connect(pan).connect(IMPACT.has(type) ? this.impactBus! : this.detailBus!);
    const out: Output = { node: gain, pan, voices: 0 };

    const tone = (o: ToneOpts) => this.tone(out, now, o);
    const noise = (o: NoiseOpts) => this.noise(out, now, o);
    /** Scattered tiny crackles after a blast: debris and secondary pops, getting quieter. */
    const crackle = (count: number, spread: number, gain: number) => {
      const n = this.lite ? Math.ceil(count / 2) : count;
      for (let i = 0; i < n; i++) {
        const delay = 0.03 + Math.random() * spread;
        noise({
          filter: 'bandpass',
          f0: 1200 + Math.random() * 2800,
          f1: 700,
          q: 1.5,
          dur: 0.015 + Math.random() * 0.03,
          gain: gain * (0.4 + Math.random() * 0.6) * (1 - delay / (spread + 0.1)),
          delay,
          drive: 2,
          wet: 0.3,
        });
      }
    };

    switch (type) {
      case 'playerShot': {
        // Soft "pulse laser": detuned saws, filtered so it's not buzzy, with a tiny click.
        const v = vary(0.04);
        tone({
          wave: 'sawtooth',
          f0: 880 * v,
          f1: 440 * v,
          dur: 0.09,
          gain: 0.05,
          detune: 12,
          filter: { type: 'lowpass', f0: 4200, f1: 700, q: 2 },
        });
        noise({ filter: 'highpass', f0: 6000, f1: 4000, dur: 0.02, gain: 0.02 });
        break;
      }
      case 'enemyShot':
        // Rounder "plasma" bolt.
        tone({
          wave: 'triangle',
          f0: 620 * vary(0.06),
          f1: 330,
          dur: 0.16,
          gain: 0.09,
          detune: 18,
          filter: { type: 'lowpass', f0: 2500, f1: 600 },
          wet: 0.15,
        });
        break;
      case 'spreadShot':
        // Heavy cannon: low growl plus a short whoosh.
        tone({
          wave: 'sawtooth',
          f0: 150 * vary(0.05),
          f1: 85,
          dur: 0.32,
          gain: 0.1,
          detune: 15,
          drive: 2,
          filter: { type: 'lowpass', f0: 1400, f1: 250, q: 3 },
          wet: 0.2,
        });
        noise({ color: 'brown', filter: 'bandpass', f0: 1200, f1: 300, dur: 0.25, gain: 0.25, q: 0.8 });
        break;
      case 'hit':
        // Dull armor thud with a faint metallic ping.
        noise({ filter: 'bandpass', f0: 1300 * vary(0.2), f1: 700, dur: 0.05, gain: 0.07, q: 1.2 });
        tone({ wave: 'sine', f0: 2400 * vary(0.1), f1: 2200, dur: 0.06, gain: 0.012 });
        break;
      case 'explosionSmall': {
        const v = vary(0.12);
        // Thump: a short, dark transient (not bright hiss — that's what sounds like a balloon).
        noise({ filter: 'lowpass', f0: 1800 * v, f1: 400, dur: 0.06, gain: 0.3, drive: 2 });
        // Body: deep rumble that holds briefly, then rolls off.
        noise({
          color: 'brown',
          filter: 'lowpass',
          f0: 1100 * v,
          f1: 160,
          dur: 0.9,
          gain: 0.7,
          attack: 0.01,
          hold: 0.08,
          drive: 3,
          wet: 0.35,
        });
        // Sub: driven triangle, so its overtones carry the weight even on laptop speakers.
        tone({ wave: 'triangle', f0: 70 * v, f1: 42, dur: 0.6, gain: 0.35, attack: 0.01, hold: 0.06, drive: 4 });
        crackle(6, 0.4, 0.05);
        break;
      }
      case 'pop':
        noise({
          color: 'brown',
          filter: 'lowpass',
          f0: 1000 * vary(0.2),
          f1: 200,
          dur: 0.35,
          gain: 0.45,
          attack: 0.005,
          hold: 0.03,
          drive: 3,
          wet: 0.3,
        });
        tone({ wave: 'triangle', f0: 90 * vary(0.15), f1: 50, dur: 0.2, gain: 0.15, drive: 3 });
        crackle(2, 0.15, 0.04);
        break;
      case 'explosionBig':
        // Thump.
        noise({ filter: 'lowpass', f0: 2500, f1: 300, dur: 0.15, gain: 0.35, drive: 2 });
        // Long, heavy rolling rumble.
        noise({
          color: 'brown',
          filter: 'lowpass',
          f0: 800,
          f1: 60,
          dur: 2.6,
          gain: 1,
          attack: 0.015,
          hold: 0.25,
          drive: 4,
          wet: 0.5,
        });
        // Second rumble slightly later, so it rolls rather than stops.
        noise({
          color: 'brown',
          filter: 'lowpass',
          f0: 600,
          f1: 45,
          dur: 1.8,
          gain: 0.5,
          attack: 0.08,
          hold: 0.2,
          delay: 0.18,
          drive: 2,
          wet: 0.6,
        });
        tone({ wave: 'triangle', f0: 55, f1: 28, dur: 2, gain: 0.5, attack: 0.02, hold: 0.2, drive: 5 });
        crackle(18, 1.4, 0.07);
        break;
      case 'playerHit':
        // Hull damage: distorted growl, crunch and a metallic ring (inharmonic partials).
        tone({
          wave: 'sawtooth',
          f0: 260,
          f1: 55,
          dur: 0.6,
          gain: 0.14,
          detune: 25,
          drive: 4,
          filter: { type: 'lowpass', f0: 2500, f1: 200 },
          wet: 0.3,
        });
        noise({ color: 'brown', filter: 'lowpass', f0: 2000, f1: 100, dur: 0.8, gain: 0.6, drive: 3, wet: 0.35 });
        tone({ wave: 'sine', f0: 523, f1: 500, dur: 0.9, gain: 0.05, wet: 0.5 });
        tone({ wave: 'sine', f0: 741, f1: 715, dur: 0.7, gain: 0.035, wet: 0.5 });
        // Falling notes, the opposite of the power-up's rising ones: something was lost.
        [523, 415, 311, 208].forEach((f, i) =>
          tone({ wave: 'triangle', f0: f, f1: f * 0.97, dur: 0.3, gain: 0.1, delay: 0.15 + i * 0.12, detune: 8, wet: 0.35 }),
        );
        break;
      case 'gameOver':
        // Slow, dark falling drone instead of a jingle.
        tone({
          wave: 'sawtooth',
          f0: 110,
          f1: 41,
          dur: 2.6,
          gain: 0.1,
          attack: 0.3,
          detune: 14,
          delay: 0.4,
          filter: { type: 'lowpass', f0: 900, f1: 150, q: 4 },
          wet: 0.7,
        });
        break;
      case 'victory':
        // Fanfare: three quick steps up, then a long bright chord.
        [523, 659, 784].forEach((f, i) =>
          tone({ wave: 'triangle', f0: f, f1: f, dur: 0.3, gain: 0.1, delay: i * 0.14, detune: 8, wet: 0.4 }),
        );
        for (const f of [523, 659, 784, 1047, 1319]) {
          tone({
            wave: 'sawtooth',
            f0: f,
            f1: f,
            dur: 2.4,
            gain: 0.035,
            attack: 0.04,
            hold: 0.7,
            delay: 0.45,
            detune: 10,
            filter: { type: 'lowpass', f0: 3500, f1: 900 },
            wet: 0.6,
          });
        }
        break;
      case 'start':
        // Rising whoosh: filtered noise sweep plus a soft tone.
        noise({ filter: 'bandpass', f0: 250, f1: 3500, dur: 0.6, gain: 0.25, attack: 0.25, q: 2, wet: 0.4 });
        tone({ wave: 'sine', f0: 220, f1: 440, dur: 0.6, gain: 0.06, attack: 0.25, wet: 0.4 });
        break;
      case 'levelUp':
        // Soft swelling chord.
        for (const f of [440, 554, 659, 880]) {
          tone({
            wave: 'triangle',
            f0: f,
            f1: f,
            dur: 1.1,
            gain: 0.035,
            attack: 0.12,
            detune: 8,
            filter: { type: 'lowpass', f0: 2500, f1: 1200 },
            wet: 0.6,
          });
        }
        break;
      case 'powerUp':
        // Quick rising arpeggio.
        [523, 659, 784, 1047].forEach((f, i) =>
          tone({
            wave: 'triangle',
            f0: f,
            f1: f,
            dur: 0.22,
            gain: 0.08,
            delay: i * 0.055,
            detune: 6,
            wet: 0.35,
          }),
        );
        break;
      case 'shieldBreak':
        // Energy field collapsing: a falling zap plus a glassy shatter.
        tone({
          wave: 'sawtooth',
          f0: 900,
          f1: 120,
          dur: 0.35,
          gain: 0.09,
          detune: 20,
          filter: { type: 'lowpass', f0: 4000, f1: 400, q: 3 },
          wet: 0.3,
        });
        noise({ filter: 'highpass', f0: 5000, f1: 2500, dur: 0.25, gain: 0.08, wet: 0.4 });
        break;
      case 'bossWarning':
        // Alarm: three slow, dark wails.
        for (const delay of [0, 0.75, 1.5]) {
          tone({
            wave: 'sawtooth',
            f0: 185,
            f1: 311,
            dur: 0.55,
            gain: 0.13,
            attack: 0.08,
            hold: 0.2,
            delay,
            detune: 14,
            drive: 2,
            filter: { type: 'lowpass', f0: 900, f1: 1800, q: 2 },
            wet: 0.4,
          });
        }
        break;
      case 'charge':
        // Rising whine: something is about to shoot or dive.
        tone({
          wave: 'triangle',
          f0: 380,
          f1: 1250,
          dur: 0.4,
          gain: 0.06,
          attack: 0.12,
          detune: 10,
          wet: 0.25,
        });
        break;
      case 'armor':
        // Clear "ping" of a shot that bounces off.
        tone({ wave: 'triangle', f0: 1900 * vary(0.05), f1: 1750, dur: 0.1, gain: 0.04, wet: 0.3 });
        tone({ wave: 'sine', f0: 2870, f1: 2800, dur: 0.07, gain: 0.02 });
        break;
      case 'pause':
        tone({ wave: 'sine', f0: 660, f1: 440, dur: 0.14, gain: 0.08, wet: 0.3 });
        break;
    }
  }

  // ---------------------------------------------------------------- graph

  private build() {
    // The default buffer is as small as possible; on phones, trade a little delay for
    // enough slack to ride out CPU spikes without dropouts.
    const ctx = new AudioContext({ latencyHint: this.lite ? 0.08 : 'interactive' });

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.005;
    compressor.release.value = 0.25;
    const master = ctx.createGain();
    master.gain.value = 0.7 * this.masterGain;
    master.connect(compressor).connect(ctx.destination);

    const impactBus = ctx.createGain();
    const detailBus = ctx.createGain();
    impactBus.connect(master);
    detailBus.connect(master);
    const musicBus = ctx.createGain();
    musicBus.connect(master);

    // Reverb: a generated impulse response (decaying stereo noise) — gives sounds space and weight.
    const reverb = ctx.createConvolver();
    reverb.buffer = this.impulse(ctx, this.lite ? 1.2 : 2.4, 2.5);
    const reverbSend = ctx.createGain();
    reverbSend.gain.value = 0.6;
    reverbSend.connect(reverb).connect(master);

    const len = ctx.sampleRate * 2;
    const white = ctx.createBuffer(1, len, ctx.sampleRate);
    const brown = ctx.createBuffer(1, len, ctx.sampleRate);
    const w = white.getChannelData(0);
    const b = brown.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      w[i] = Math.random() * 2 - 1;
      // Brown noise: integrated white noise → energy concentrated in the lows (rumble).
      last = (last + 0.02 * w[i]) / 1.02;
      b[i] = last * 3.5;
    }

    const curve = new Float32Array(1024);
    for (let i = 0; i < curve.length; i++) {
      const x = (i / (curve.length - 1)) * 2 - 1;
      curve[i] = Math.tanh(x * 2.5) / Math.tanh(2.5);
    }

    this.ctx = ctx;
    this.master = master;
    this.impactBus = impactBus;
    this.detailBus = detailBus;
    this.reverbSend = reverbSend;
    this.musicBus = musicBus;
    this.white = white;
    this.brown = brown;
    this.driveCurve = curve;
  }

  private impulse(ctx: AudioContext, seconds: number, decay: number) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** decay;
    }
    return buf;
  }

  /** Briefly pull shots/hits (and a little of the music) down so big impacts cut through. */
  private duck(now: number) {
    for (const [bus, depth] of [
      [this.detailBus!, 0.35],
      [this.musicBus!, 0.6],
    ] as const) {
      const g = bus.gain;
      g.cancelScheduledValues(now);
      g.setValueAtTime(g.value, now);
      g.linearRampToValueAtTime(depth, now + 0.02);
      g.linearRampToValueAtTime(1, now + 0.6);
    }
  }

  // ----------------------------------------------------------- primitives

  /**
   * Envelope + optional drive + dry/reverb routing shared by tone() and noise().
   * Returns the envelope to feed, and all nodes created, for release().
   */
  private voice(out: Output, t: number, o: Common) {
    const ctx = this.ctx!;
    const env = ctx.createGain();
    const attackEnd = t + (o.attack ?? 0.002);
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(o.gain, attackEnd);
    if (o.hold) {
      const holdEnd = attackEnd + o.hold;
      env.gain.setValueAtTime(o.gain, holdEnd);
      // Natural exponential tail, ~-50 dB by the end of `dur`.
      env.gain.setTargetAtTime(0, holdEnd, Math.max(0.01, (t + o.dur - holdEnd) / 6));
    } else {
      env.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    }

    const nodes: AudioNode[] = [env];
    let head: AudioNode = env;
    if (o.drive) {
      const pre = ctx.createGain();
      pre.gain.value = o.drive;
      const shaper = ctx.createWaveShaper();
      shaper.curve = this.driveCurve!;
      const post = ctx.createGain();
      post.gain.value = 1 / Math.sqrt(o.drive);
      env.connect(pre).connect(shaper).connect(post);
      nodes.push(pre, shaper, post);
      head = post;
    }
    head.connect(out.node);
    if (o.wet) {
      const send = ctx.createGain();
      send.gain.value = o.wet * this.level;
      head.connect(send).connect(this.reverbSend!);
      nodes.push(send);
    }
    return { env, nodes };
  }

  /** Clean up a voice when it ends, and the shared output after its last voice. */
  private release(out: Output, sources: AudioScheduledSourceNode[], nodes: AudioNode[]) {
    out.voices++;
    releaseWhenDone(sources, nodes, () => {
      if (--out.voices > 0) return;
      out.node.disconnect();
      out.pan.disconnect();
    });
  }

  private tone(out: Output, now: number, o: ToneOpts) {
    const ctx = this.ctx!;
    const t = now + (o.delay ?? 0);
    const end = t + o.dur + 0.05;
    const { env, nodes } = this.voice(out, t, o);

    let input: AudioNode = env;
    if (o.filter) {
      const f = ctx.createBiquadFilter();
      f.type = o.filter.type;
      f.Q.value = o.filter.q ?? 0.7;
      f.frequency.setValueAtTime(o.filter.f0, t);
      f.frequency.exponentialRampToValueAtTime(Math.max(20, o.filter.f1), t + o.dur);
      f.connect(env);
      nodes.push(f);
      input = f;
    }

    const oscs: OscillatorNode[] = [];
    const detunes = o.detune ? [-o.detune, o.detune] : [0];
    for (const cents of detunes) {
      const osc = ctx.createOscillator();
      osc.type = o.wave;
      osc.detune.value = cents;
      osc.frequency.setValueAtTime(o.f0, t);
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.f1), t + o.dur);
      const g = ctx.createGain();
      g.gain.value = 1 / detunes.length;
      osc.connect(g).connect(input);
      osc.start(t);
      osc.stop(end);
      oscs.push(osc);
      nodes.push(g);
    }
    this.release(out, oscs, nodes);
  }

  private noise(out: Output, now: number, o: NoiseOpts) {
    const ctx = this.ctx!;
    const t = now + (o.delay ?? 0);
    const { env, nodes } = this.voice(out, t, o);
    const src = ctx.createBufferSource();
    src.buffer = o.color === 'brown' ? this.brown! : this.white!;
    const filter = ctx.createBiquadFilter();
    filter.type = o.filter;
    filter.Q.value = o.q ?? 0.7;
    filter.frequency.setValueAtTime(o.f0, t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), t + o.dur);
    src.connect(filter).connect(env);
    // Random start offset so consecutive bursts aren't identical.
    src.start(t, Math.random() * 1.0);
    src.stop(t + o.dur + 0.05);
    this.release(out, [src], [filter, ...nodes]);
  }
}

// Re-running this module during development would otherwise leave the old
// AudioContext (and anything still connected to it) alive.
const hot = globalThis as { __shmupSfx?: Sfx };
hot.__shmupSfx?.dispose();
export const sfx = (hot.__shmupSfx = new Sfx());
