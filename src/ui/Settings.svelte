<!--
  Settings menu, opened from the start screen (ESC) or the pause screen (ENTER). Keyboard:
  up/down picks a row, left/right changes it, ENTER/SPACE toggles, ESC goes back. Sound rows have
  both: a level, and a switch that keeps it. The mouse picks a level on the bar, the rest of the row is the switch.
  The letter shortcuts (B, M, N, L, F) keep working everywhere and are shown per row.
-->
<script lang="ts">
  import { sfx } from '../audio/sfx';
  import { fullscreenHelps } from '../game/fullscreen';
  import { t, toggleLang } from '../game/i18n.svelte';
  import type { Input } from '../game/input';
  import { changeLevel, isSoundOn, SENSITIVITY_STEP, setLevel, settings, SLIDER_STEPS, toggleSound, ui, type Slider, type SoundKind } from '../game/ui.svelte';
  import { swallowClick } from './press';
  import { versionText } from './version';

  interface Props {
    input: Input;
    onclose: () => void;
  }
  const { input, onclose }: Props = $props();

  type Row =
    | { kind: 'sound'; key: SoundKind; shortcut: string }
    | { kind: 'sensitivity'; key: 'sensitivity' }
    | { kind: 'toggle'; key: 'bloom' | 'fullscreen'; shortcut: string }
    | { kind: 'lang'; shortcut: string }
    | { kind: 'back' };

  const rows = $derived<Row[]>([
    { kind: 'sound', key: 'effects', shortcut: 'M' },
    { kind: 'sound', key: 'music', shortcut: 'N' },
    { kind: 'sensitivity', key: 'sensitivity' },
    { kind: 'toggle', key: 'bloom', shortcut: 'B' },
    ...(fullscreenHelps() ? [{ kind: 'toggle', key: 'fullscreen', shortcut: 'F' } as const] : []),
    { kind: 'lang', shortcut: 'L' },
    { kind: 'back' },
  ]);

  let chosen = $state(0);
  /** The list gets shorter when full screen stops being useful, for example on a phone that's turned upright. */
  const selected = $derived(Math.min(chosen, rows.length - 1));
  const T = $derived(t());

  const version = $derived(versionText());

  function label(row: Row) {
    if ('key' in row) return T[row.key];
    if (row.kind === 'lang') return T.language;
    return T.back;
  }

  const isOn = (slider: Slider) => slider === 'sensitivity' || isSoundOn(slider);
  const percent = (slider: Slider) => settings[`${slider}Level`] * (slider === 'sensitivity' ? SENSITIVITY_STEP : 100 / SLIDER_STEPS);

  /** Short sound so the new effects level can be heard right away. */
  function preview(slider: Slider) {
    if (slider === 'effects') setTimeout(() => sfx.play('pause'));
  }

  /** dir: -1 = left, 1 = right, 0 = activate (ENTER/SPACE). */
  function change(row: Row, dir: number) {
    if (row.kind === 'sound') {
      if (dir === 0) toggleSound(row.key);
      else changeLevel(row.key, dir);
      preview(row.key);
    } else if (row.kind === 'sensitivity') {
      if (dir !== 0) changeLevel(row.key, dir);
    } else if (row.kind === 'toggle') {
      settings[row.key] = !settings[row.key];
    } else if (row.kind === 'lang') {
      toggleLang();
    } else if (dir === 0) {
      onclose();
    }
  }

  const KEYS: Record<string, () => void> = {
    ArrowUp: () => (chosen = (selected - 1 + rows.length) % rows.length),
    KeyW: () => KEYS.ArrowUp(),
    ArrowDown: () => (chosen = (selected + 1) % rows.length),
    KeyS: () => KEYS.ArrowDown(),
    ArrowLeft: () => change(rows[selected], -1),
    KeyA: () => KEYS.ArrowLeft(),
    ArrowRight: () => change(rows[selected], 1),
    KeyD: () => KEYS.ArrowRight(),
    Enter: () => change(rows[selected], 0),
    Space: () => KEYS.Enter(),
    Escape: () => onclose(),
    Backspace: () => onclose(),
  };

  function onKeyDown(e: KeyboardEvent) {
    const action = KEYS[e.code];
    if (!action) return;
    // Holding left/right keeps adjusting a slider; other keys act once per press.
    const repeatable = /Arrow(Left|Right)|Key[AD]/.test(e.code);
    if (e.repeat && !repeatable) return;
    e.preventDefault();
    input.consume(e.code); // so the game doesn't also see ESC/ENTER
    action();
  }

  /** Touch / click: select the row and act on it (rows with a level also have − / + buttons). */
  function onRowTap(e: PointerEvent, i: number) {
    e.stopPropagation();
    swallowClick();
    chosen = i;
    change(rows[i], 0);
  }

  function onStep(e: PointerEvent, i: number, dir: number) {
    e.stopPropagation();
    swallowClick();
    chosen = i;
    change(rows[i], dir);
  }

  /** Press on the bar or drag along it: the level goes up to the square under the pointer. */
  function onBarPress(e: PointerEvent & { currentTarget: HTMLElement }, slider: Slider, i: number) {
    e.stopPropagation();
    swallowClick();
    chosen = i;
    e.currentTarget.setPointerCapture(e.pointerId); // so dragging goes on next to the bar
    pickLevel(e, slider);
  }

  function pickLevel(e: PointerEvent & { currentTarget: HTMLElement }, slider: Slider) {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const { left, width } = e.currentTarget.getBoundingClientRect();
    // Not down to 0: switching off is what the rest of the row does.
    const level = Math.max(1, Math.min(SLIDER_STEPS, Math.ceil(((e.clientX - left) / width) * SLIDER_STEPS)));
    if (isOn(slider) && level === settings[`${slider}Level`]) return;
    setLevel(slider, level);
    preview(slider);
  }
</script>

<svelte:window onkeydown={onKeyDown} />

{#snippet level(slider: Slider, i: number)}
  {#if ui.touch}
    <button class="step" onpointerdown={(e) => onStep(e, i, -1)}>−</button>
  {:else}
    <span
      class={{ bar: true, off: !isOn(slider) }}
      role="slider"
      tabindex="-1"
      aria-label={T[slider]}
      aria-valuemin={slider === 'sensitivity' ? 1 : 0}
      aria-valuemax={SLIDER_STEPS}
      aria-valuenow={settings[`${slider}Level`]}
      onpointerdown={(e) => onBarPress(e, slider, i)}
      onpointermove={(e) => pickLevel(e, slider)}
    >
      {#each { length: SLIDER_STEPS }, step (step)}
        <span class={{ square: true, filled: step < settings[`${slider}Level`] }}></span>
      {/each}
    </span>
  {/if}
  <span class={{ pct: true, off: !isOn(slider) }}>{isOn(slider) ? `${percent(slider)}%` : T.off}</span>
  {#if ui.touch}
    <button class="step" onpointerdown={(e) => onStep(e, i, 1)}>+</button>
  {/if}
{/snippet}

<div class="overlay">
  <h2>{T.settings}</h2>
  <ul>
    {#each rows as row, i (i)}
      <li class={{ selected: i === selected, touch: ui.touch }} onpointerdown={(e) => onRowTap(e, i)}>
        <span class="cursor">{i === selected ? '▸' : ''}</span>
        <span class="name">{label(row)}</span>
        <span class="value">
          {#if row.kind === 'sound' || row.kind === 'sensitivity'}
            {@render level(row.key, i)}
          {:else if row.kind === 'toggle'}
            <span class={{ off: !settings[row.key] }}>{settings[row.key] ? T.on : T.off}</span>
          {:else if row.kind === 'lang'}
            {T.langName}
          {/if}
        </span>
        <span class="key">{!ui.touch && 'shortcut' in row ? row.shortcut : ''}</span>
      </li>
    {/each}
  </ul>
  {#if version}
    <p class="version">{T.version}{T.colon}{version}</p>
  {/if}
  {#if !ui.touch}
    <p class="nav">{T.menuNav}{ui.state === 'paused' ? `  ·  ${T.menuNavResume}` : ''}</p>
  {/if}
</div>

<style>
  .overlay {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    background: rgba(5, 4, 12, 0.7);
  }

  h2 {
    margin: 0 0 20px;
    font-size: clamp(26px, 6vmin, 44px);
    color: #fff27a;
    text-shadow:
      0 0 12px #ff4fd8,
      0 0 30px #ff4fd8;
  }

  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    width: min(90%, 440px);
  }

  li {
    pointer-events: auto;
    cursor: pointer;
    display: grid;
    grid-template-columns: 1.2em 1fr auto 2em;
    align-items: center;
    gap: 8px;
    padding: 7px 10px;
    font-size: 16px;
    opacity: 0.65;
    border-radius: 4px;
  }

  li.touch {
    padding: 10px;
    font-size: 15px;
  }

  li.selected {
    opacity: 1;
    background: rgba(53, 232, 255, 0.12);
    box-shadow: inset 0 0 0 1px rgba(53, 232, 255, 0.45);
  }

  .cursor {
    color: #fff27a;
  }

  .value {
    display: flex;
    gap: 10px;
    align-items: center;
    font-variant-numeric: tabular-nums;
  }

  .step {
    pointer-events: auto;
    width: 36px;
    height: 32px;
    font: inherit;
    font-size: 20px;
    line-height: 1;
    color: inherit;
    background: rgba(53, 232, 255, 0.12);
    border: 1px solid rgba(53, 232, 255, 0.6);
    border-radius: 6px;
    touch-action: none;
  }

  /* Drawn, since filled and empty squares of a font differ in width. The padding makes it easier to hit. */
  .bar {
    display: flex;
    padding: 5px 0;
    outline: none; /* the row is highlighted already */
    color: #35e8ff;
  }

  .square {
    box-sizing: border-box;
    width: 10px;
    height: 10px;
    margin: 0 1.5px;
    border: 1px solid currentColor;
  }

  .filled {
    background: currentColor;
  }

  /* As wide as the longest text, so the bars don't move. */
  .pct {
    width: 3.6em;
    text-align: right;
  }

  .off {
    opacity: 0.5;
  }

  .key {
    justify-self: end;
    min-width: 1.6em;
    text-align: center;
    font-size: 12px;
    border-radius: 3px;
  }

  .key:not(:empty) {
    border: 1px solid rgba(255, 255, 255, 0.5);
    padding: 1px 4px;
  }

  .version {
    margin: 14px 0 0;
    font-size: 12px;
    opacity: 0.7;
  }

  .nav {
    margin-top: 20px;
    font-size: 12px;
    opacity: 0.7;
    white-space: pre-wrap;
    text-align: center;
  }
</style>
