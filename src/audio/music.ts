/**
 * Generated synthwave background music (Web Audio API, no files).
 *
 * A step sequencer plays 16th notes over a 4-bar loop. Each themed world brings its
 * own chord progression, tempo offset and instrument waveforms (see worlds/<name>/look.ts).
 * Layers (pad, bass, drums, arpeggio, …) come in and the tempo rises as the game gets more
 * difficult. Bosses get all layers and a faster beat. Changes are applied at the start of a bar so
 * transitions stay on the beat.
 *
 * Scheduling uses the standard "look-ahead" pattern: a timer wakes up every 25 ms and
 * schedules all notes due in the next 200 ms on the precise AudioContext clock.
 */
import { LOOKS, type Chord } from '../game/worlds';
import type { GameState } from '../game/world';
import { sfx } from './sfx';
import { releaseWhenDone } from './voices';

type Layer = 'pad' | 'bass' | 'kick' | 'hat' | 'arp' | 'snare' | 'hat16' | 'arpHigh';

interface Arrangement {
  bpm: number;
  layers: Layer[];
  /** 0..1, opens the filters on bass/arp for a brighter, more energetic sound. */
  brightness: number;
  progression: Chord[];
  padWave: OscillatorType;
  arpWave: OscillatorType;
}

const BOSS_BPM = 8;

/** What plays in which situation and world. */
function arrangementFor(state: GameState, difficulty: number, worldIndex: number, boss: boolean): Arrangement {
  const theme = LOOKS[worldIndex].music;
  const base = { progression: theme.progression, padWave: theme.padWave, arpWave: theme.arpWave };
  if (state === 'menu') return { ...base, bpm: 92, layers: ['pad', 'arp'], brightness: 0 };
  if (state === 'gameover') return { ...base, bpm: 92, layers: ['pad'], brightness: 0 };

  // Layers build with the difficulty; they stay at full intensity once all are in.
  const intensity = boss ? 5 : Math.min(5, Math.floor(1 + (difficulty - 1) * 2));
  const layers: Layer[] = ['pad', 'bass', 'kick', 'hat'];
  if (intensity >= 2) layers.push('arp');
  if (intensity >= 3) layers.push('snare');
  if (intensity >= 4) layers.push('hat16');
  if (intensity >= 5) layers.push('arpHigh');
  return {
    ...base,
    bpm: 100 + (intensity - 1) * 3 + theme.bpmOffset + (boss ? BOSS_BPM : 0),
    layers,
    brightness: (intensity - 1) / 4,
  };
}

const STEPS_PER_BAR = 16;
const BARS = 4; // every progression has 4 chords
const LOOP_STEPS = STEPS_PER_BAR * BARS;
const LOOK_AHEAD = 0.2; // seconds
const TICK_MS = 25;

const midiToHz = (n: number) => 440 * 2 ** ((n - 69) / 12);

interface NoteOpts {
  wave: OscillatorType;
  freq: number;
  t: number;
  dur: number;
  gain: number;
  attack?: number;
  release?: number;
  detune?: number;
  filter?: { f0: number; f1?: number; q?: number };
}

class Music {
  private started = false;
  private timer?: ReturnType<typeof setInterval>;
  private active = true;
  private enabled = true;
  private volume = 1;

  private ctx?: AudioContext;
  private out?: GainNode; // on/off + overall music volume
  private muffle?: BiquadFilterNode; // closes when paused
  private pump?: GainNode; // sidechain "pumping" for pad/bass/arp
  private delayIn?: GainNode; // echo send for the arpeggio
  private delay?: DelayNode;
  private reverb?: AudioNode;

  private step = 0;
  private nextTime = 0;
  private current: Arrangement = arrangementFor('menu', 1, 0, false);
  private pending: Arrangement = this.current;
  private paused = false;

  /** Call every frame; cheap when nothing changed. Starts the music once audio is unlocked. */
  update(state: GameState, difficulty: number, worldIndex: number, boss: boolean) {
    if (!this.started) this.start();
    if (!this.started) return;

    this.pending = arrangementFor(state === 'paused' ? 'playing' : state, difficulty, worldIndex, boss);

    const paused = state === 'paused';
    if (paused !== this.paused) {
      this.paused = paused;
      // Muffled, as if heard through a wall, while paused.
      this.muffle!.frequency.setTargetAtTime(paused ? 450 : 20000, this.ctx!.currentTime, 0.08);
    }
  }

  setEnabled(on: boolean) {
    this.enabled = on;
    this.applyGain();
  }

  /** Stop scheduling notes while the audio is suspended (see Sfx.setActive), so nothing wakes the CPU. */
  setActive(on: boolean) {
    this.active = on;
    this.updateTimer();
  }

  private updateTimer() {
    clearInterval(this.timer);
    if (this.started && this.active) this.timer = setInterval(() => this.schedule(), TICK_MS);
  }

  /** Music volume as a gain factor, 1 = as designed. */
  setVolume(gain: number) {
    this.volume = gain;
    this.applyGain();
  }

  private get gain() {
    return this.enabled ? 0.32 * this.volume : 0;
  }

  private applyGain() {
    if (this.out && this.ctx) this.out.gain.setTargetAtTime(this.gain, this.ctx.currentTime, 0.05);
  }

  private start() {
    const graph = sfx.graph;
    if (!graph) return;
    const ctx = graph.ctx;

    const out = ctx.createGain();
    out.gain.value = this.gain;
    const muffle = ctx.createBiquadFilter();
    muffle.type = 'lowpass';
    muffle.frequency.value = 20000;
    muffle.connect(out).connect(graph.music);

    const pump = ctx.createGain();
    pump.connect(muffle);

    // Echo for the arpeggio: a dotted-8th delay with darkening feedback.
    const delayIn = ctx.createGain();
    const delay = ctx.createDelay(2);
    const feedback = ctx.createGain();
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 2500;
    feedback.gain.value = 0.38;
    delayIn.connect(delay);
    delay.connect(tone).connect(feedback).connect(delay);
    tone.connect(muffle);

    this.ctx = ctx;
    this.out = out;
    this.muffle = muffle;
    this.pump = pump;
    this.delayIn = delayIn;
    this.reverb = graph.reverb;
    this.delay = delay;

    this.nextTime = ctx.currentTime + 0.1;
    this.started = true;
    this.updateTimer();
  }

  /** Stop for good (used when Vite hot-reloads this module during development). */
  dispose() {
    clearInterval(this.timer);
    this.out?.disconnect();
    this.started = false;
  }

  private schedule() {
    const ctx = this.ctx!;
    while (this.nextTime < ctx.currentTime + LOOK_AHEAD) {
      // Lagging far behind (e.g. the tab was in the background): skip ahead instead of
      // firing a burst of stale notes.
      if (this.nextTime < ctx.currentTime - 0.1) this.nextTime = ctx.currentTime + 0.05;

      if (this.step % STEPS_PER_BAR === 0) this.current = this.pending;
      // Muted music would cost as much CPU as audible music, so only keep the beat.
      if (this.gain > 0) this.playStep(this.step, this.nextTime);
      this.nextTime += this.stepDur;
      this.step = (this.step + 1) % LOOP_STEPS;
    }
  }

  private get stepDur() {
    return 60 / this.current.bpm / 4;
  }

  private playStep(step: number, t: number) {
    const a = this.current;
    const has = (l: Layer) => a.layers.includes(l);
    const inBar = step % STEPS_PER_BAR;
    const bar = Math.floor(step / STEPS_PER_BAR);
    const chord = a.progression[bar % a.progression.length];
    const s = this.stepDur;
    const beat = s * 4;

    this.delay!.delayTime.setValueAtTime(s * 3, t);

    // ---- pad: one long chord per bar
    if (has('pad') && inBar === 0) {
      for (const n of chord.pad) {
        const pad: NoteOpts = {
          wave: a.padWave,
          freq: midiToHz(n),
          t,
          dur: s * STEPS_PER_BAR,
          gain: 0.05,
          attack: 0.5,
          release: 0.8,
          detune: 9,
          filter: { f0: 900, q: 0.8 },
        };
        this.note(this.pump!, pad, 0.5);
      }
    }

    // ---- bass: pulsing 8ths on the root, octave jump at the end of the bar
    if (has('bass') && inBar % 2 === 0) {
      const n = chord.root - 12 + (inBar === 14 ? 12 : 0);
      this.note(this.pump!, {
        wave: 'sawtooth',
        freq: midiToHz(n),
        t,
        dur: s * 1.7,
        gain: 0.2,
        attack: 0.005,
        release: 0.05,
        detune: 6,
        filter: { f0: 500 + a.brightness * 900, f1: 180, q: 4 },
      });
    }

    // ---- arpeggio: chord tones going up in 16ths, with echo
    if (has('arp')) {
      const tones = [...chord.pad, chord.pad[0] + 12];
      const quiet = a.layers.length <= 2; // softer in the menu
      const n = tones[inBar % tones.length] + 12;
      const opts: NoteOpts = {
        wave: a.arpWave,
        freq: midiToHz(n),
        t,
        dur: s * 0.5,
        gain: quiet ? 0.025 : 0.04,
        attack: 0.003,
        release: 0.08,
        filter: { f0: 1400 + a.brightness * 2500, f1: 600, q: 2 },
      };
      this.note(this.pump!, opts, 0.2, true);
      if (has('arpHigh') && inBar % 2 === 1) {
        this.note(this.pump!, { ...opts, freq: midiToHz(n + 12), gain: 0.02 }, 0.3, true);
      }
    }

    // ---- drums
    if (has('kick') && inBar % 4 === 0) {
      this.kick(t);
      // Sidechain pump: pad/bass/arp duck on every kick and swell back.
      const g = this.pump!.gain;
      g.setValueAtTime(0.35, t);
      g.linearRampToValueAtTime(1, t + beat * 0.6);
    }
    if (has('snare') && inBar % 8 === 4) this.snare(t, 1);
    if (has('snare') && bar === 3 && (inBar === 14 || inBar === 15)) this.snare(t, 0.5); // fill
    if (has('hat') && inBar % 4 === 2) this.hat(t, 0.05, 0.06); // offbeat
    if (has('hat16') && inBar % 2 === 1) this.hat(t, 0.02, 0.025);
  }

  // ---------------------------------------------------------- instruments

  /**
   * A synth note: detuned oscillators → sweeping lowpass → envelope.
   * @param wet reverb send level
   * @param echo also send to the delay
   */
  private note(dest: AudioNode, o: NoteOpts, wet = 0, echo = false) {
    const ctx = this.ctx!;
    const attack = o.attack ?? 0.01;
    const release = o.release ?? 0.1;
    const end = o.t + o.dur;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0, o.t);
    env.gain.linearRampToValueAtTime(o.gain, o.t + attack);
    env.gain.setValueAtTime(o.gain, Math.max(o.t + attack, end));
    env.gain.setTargetAtTime(0, Math.max(o.t + attack, end), release / 4);

    const nodes: AudioNode[] = [env];
    const oscs: OscillatorNode[] = [];
    let input: AudioNode = env;
    if (o.filter) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.Q.value = o.filter.q ?? 0.7;
      f.frequency.setValueAtTime(o.filter.f0, o.t);
      if (o.filter.f1) f.frequency.exponentialRampToValueAtTime(o.filter.f1, end);
      f.connect(env);
      nodes.push(f);
      input = f;
    }

    const detunes = o.detune ? [-o.detune, o.detune] : [0];
    for (const cents of detunes) {
      const osc = ctx.createOscillator();
      osc.type = o.wave;
      osc.frequency.value = o.freq;
      osc.detune.value = cents;
      const g = ctx.createGain();
      g.gain.value = 1 / detunes.length;
      osc.connect(g).connect(input);
      osc.start(o.t);
      osc.stop(end + release + 0.05);
      oscs.push(osc);
      nodes.push(g);
    }

    env.connect(dest);
    if (wet) {
      const send = ctx.createGain();
      send.gain.value = wet;
      env.connect(send).connect(this.reverb!);
      nodes.push(send);
    }
    if (echo) env.connect(this.delayIn!);
    releaseWhenDone(oscs, nodes);
  }

  private kick(t: number) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(0.5, t + 0.003);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    osc.connect(env).connect(this.muffle!);
    osc.start(t);
    osc.stop(t + 0.4);
    releaseWhenDone([osc], [env]);
  }

  private snare(t: number, level: number) {
    const ctx = this.ctx!;
    const src = this.noiseSource();
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1800;
    f.Q.value = 0.8;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(0.14 * level, t + 0.002);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    src.connect(f).connect(env).connect(this.muffle!);
    const send = ctx.createGain();
    send.gain.value = 0.35;
    env.connect(send).connect(this.reverb!);
    src.start(t, Math.random());
    src.stop(t + 0.25);
    releaseWhenDone([src], [f, env, send]);
  }

  private hat(t: number, gain: number, dur: number) {
    const ctx = this.ctx!;
    const src = this.noiseSource();
    const f = ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 7500;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(gain, t + 0.001);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(env).connect(this.muffle!);
    src.start(t, Math.random());
    src.stop(t + dur + 0.02);
    releaseWhenDone([src], [f, env]);
  }

  private noiseBuffer?: AudioBuffer;
  private noiseSource() {
    const ctx = this.ctx!;
    if (!this.noiseBuffer) {
      const len = ctx.sampleRate * 2;
      this.noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    return src;
  }
}

// During development, Vite re-runs this module after edits (here or in sfx.ts) without
// calling a dispose hook, so stop the previous instance explicitly. Otherwise two music
// engines play over each other and settings only reach the new one.
const hot = globalThis as { __shmupMusic?: Music };
hot.__shmupMusic?.dispose();
export const music = (hot.__shmupMusic = new Music());
