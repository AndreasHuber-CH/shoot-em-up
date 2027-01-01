<!--
  Settings menu, opened from the start screen (ESC) or the pause screen (ENTER). Keyboard:
  up/down picks a row, left/right changes it, ENTER/SPACE toggles, ESC goes back. Sound rows have
  both: a level, and a switch that keeps it.
  The letter shortcuts (B, M, N, L, F) keep working everywhere and are shown per row.
-->
<script lang="ts">
  import { sfx } from '../audio/sfx';
  import { fullscreen, toggleFullscreen } from '../game/fullscreen.svelte';
  import { t, toggleLang } from '../game/i18n.svelte';
  import type { Input } from '../game/input';
  import { changeLevel, isSoundOn, settings, toggleSound, ui, VOLUME_STEPS, type SoundKind } from '../game/ui.svelte';
  import { versionText } from './version';

  interface Props {
    input: Input;
    onclose: () => void;
  }
  const { input, onclose }: Props = $props();

  type Row =
    | { kind: 'sound'; key: SoundKind; shortcut: string }
    | { kind: 'toggle'; key: 'bloom'; shortcut: string }
    | { kind: 'fullscreen'; shortcut: string }
    | { kind: 'lang'; shortcut: string }
    | { kind: 'back' };

  const ROWS: Row[] = [
    { kind: 'sound', key: 'effects', shortcut: 'M' },
    { kind: 'sound', key: 'music', shortcut: 'N' },
    { kind: 'toggle', key: 'bloom', shortcut: 'B' },
    ...(fullscreen.supported ? [{ kind: 'fullscreen', shortcut: 'F' } as const] : []),
    { kind: 'lang', shortcut: 'L' },
    { kind: 'back' },
  ];

  let selected = $state(0);
  const T = $derived(t());

  const version = $derived(versionText());

  function label(row: Row) {
    if (row.kind === 'sound' || row.kind === 'toggle') return T[row.key];
    if (row.kind === 'fullscreen') return T.fullscreen;
    if (row.kind === 'lang') return T.language;
    return T.back;
  }

  /** dir: -1 = left, 1 = right, 0 = activate (ENTER/SPACE). */
  function change(row: Row, dir: number) {
    if (row.kind === 'sound') {
      if (dir === 0) toggleSound(row.key);
      else changeLevel(row.key, dir);
      // Short preview so the new effects level can be heard right away.
      if (row.key === 'effects') setTimeout(() => sfx.play('pause'));
    } else if (row.kind === 'toggle') {
      settings[row.key] = !settings[row.key];
    } else if (row.kind === 'fullscreen') {
      toggleFullscreen();
    } else if (row.kind === 'lang') {
      toggleLang();
    } else if (dir === 0) {
      onclose();
    }
  }

  const KEYS: Record<string, () => void> = {
    ArrowUp: () => (selected = (selected - 1 + ROWS.length) % ROWS.length),
    KeyW: () => KEYS.ArrowUp(),
    ArrowDown: () => (selected = (selected + 1) % ROWS.length),
    KeyS: () => KEYS.ArrowDown(),
    ArrowLeft: () => change(ROWS[selected], -1),
    KeyA: () => KEYS.ArrowLeft(),
    ArrowRight: () => change(ROWS[selected], 1),
    KeyD: () => KEYS.ArrowRight(),
    Enter: () => change(ROWS[selected], 0),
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

  /** Touch / click: select the row and act on it (sound rows also have − / + buttons). */
  function onRowTap(e: PointerEvent, i: number) {
    e.stopPropagation();
    selected = i;
    pressed = i;
    if (ROWS[i].kind !== 'fullscreen') change(ROWS[i], 0);
  }

  /** The row where the press began. The tap that opened the settings may end on a row, and must not count. */
  let pressed = -1;
  /** Full screen has to wait for the full click, see toggleFullscreen. */
  function onRowClick(i: number) {
    if (pressed === i && ROWS[i].kind === 'fullscreen') change(ROWS[i], 0);
    pressed = -1;
  }

  function onStep(e: PointerEvent, i: number, dir: number) {
    e.stopPropagation();
    selected = i;
    change(ROWS[i], dir);
  }

  const bar = (v: number) => '■'.repeat(v) + '□'.repeat(VOLUME_STEPS - v);
</script>

<svelte:window onkeydown={onKeyDown} />

{#snippet level(kind: SoundKind, i: number)}
  {#if ui.touch}
    <button class="step" onpointerdown={(e) => onStep(e, i, -1)}>−</button>
  {:else}
    <span class={{ bar: true, off: !isSoundOn(kind) }}>{bar(settings[`${kind}Level`])}</span>
  {/if}
  <span class={{ pct: true, off: !isSoundOn(kind) }}>{isSoundOn(kind) ? `${settings[`${kind}Level`] * 10}%` : T.off}</span>
  {#if ui.touch}
    <button class="step" onpointerdown={(e) => onStep(e, i, 1)}>+</button>
  {/if}
{/snippet}

<div class="overlay">
  <h2>{T.settings}</h2>
  <ul>
    {#each ROWS as row, i (i)}
      <!-- The keyboard is handled for the whole menu, see KEYS. -->
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
      <li class={{ selected: i === selected, touch: ui.touch }} onpointerdown={(e) => onRowTap(e, i)} onclick={() => onRowClick(i)}>
        <span class="cursor">{i === selected ? '▸' : ''}</span>
        <span class="name">{label(row)}</span>
        <span class="value">
          {#if row.kind === 'sound'}
            {@render level(row.key, i)}
          {:else if row.kind === 'toggle'}
            <span class={{ off: !settings[row.key] }}>{settings[row.key] ? T.on : T.off}</span>
          {:else if row.kind === 'fullscreen'}
            <span class={{ off: !fullscreen.on }}>{fullscreen.on ? T.on : T.off}</span>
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

  .bar {
    letter-spacing: 0.05em;
    color: #35e8ff;
  }

  .pct {
    min-width: 3.2em;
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
