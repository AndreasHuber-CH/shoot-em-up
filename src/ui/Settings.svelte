<!--
  Settings menu on top of the pause screen (opened with ENTER). Keyboard only:
  up/down picks a row, left/right changes it, ENTER/SPACE toggles, ESC goes back.
  The letter shortcuts (B, M, N, L) keep working everywhere and are shown per row.
-->
<script lang="ts">
  import { sfx } from '../audio/sfx';
  import { t, toggleLang } from '../game/i18n.svelte';
  import type { Input } from '../game/input';
  import { settings, VOLUME_STEPS } from '../game/ui.svelte';
  import type { World } from '../game/world';

  interface Props {
    world: World;
    input: Input;
  }
  const { world, input }: Props = $props();

  type VolumeKey = 'masterVolume' | 'sfxVolume' | 'musicVolume';
  type ToggleKey = 'sound' | 'music' | 'bloom';
  type Row =
    | { kind: 'volume'; key: VolumeKey }
    | { kind: 'toggle'; key: ToggleKey; shortcut: string }
    | { kind: 'lang'; shortcut: string }
    | { kind: 'back' };

  const ROWS: Row[] = [
    { kind: 'volume', key: 'masterVolume' },
    { kind: 'volume', key: 'sfxVolume' },
    { kind: 'volume', key: 'musicVolume' },
    { kind: 'toggle', key: 'sound', shortcut: 'M' },
    { kind: 'toggle', key: 'music', shortcut: 'N' },
    { kind: 'toggle', key: 'bloom', shortcut: 'B' },
    { kind: 'lang', shortcut: 'L' },
    { kind: 'back' },
  ];

  let selected = $state(0);
  const T = $derived(t());

  function label(row: Row) {
    if (row.kind === 'volume' || row.kind === 'toggle') return T[row.key];
    if (row.kind === 'lang') return T.language;
    return T.back;
  }

  function close() {
    world.settingsOpen = false;
  }

  /** dir: -1 = left, 1 = right, 0 = activate (ENTER/SPACE). */
  function change(row: Row, dir: number) {
    if (row.kind === 'volume') {
      const step = dir === 0 ? 0 : dir;
      const v = Math.max(0, Math.min(VOLUME_STEPS, settings[row.key] + step));
      if (v === settings[row.key]) return;
      settings[row.key] = v;
      // Short preview so the new effects level can be heard while paused.
      if (row.key !== 'musicVolume') setTimeout(() => sfx.play('pause'));
    } else if (row.kind === 'toggle') {
      settings[row.key] = !settings[row.key];
    } else if (row.kind === 'lang') {
      toggleLang();
    } else if (dir === 0) {
      close();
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
    Escape: close,
    Backspace: close,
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

  const bar = (v: number) => '■'.repeat(v) + '□'.repeat(VOLUME_STEPS - v);
</script>

<svelte:window onkeydown={onKeyDown} />

<div class="overlay">
  <h2>{T.settings}</h2>
  <ul>
    {#each ROWS as row, i (i)}
      <li class={{ selected: i === selected }}>
        <span class="cursor">{i === selected ? '▸' : ''}</span>
        <span class="name">{label(row)}</span>
        <span class="value">
          {#if row.kind === 'volume'}
            <span class="bar">{bar(settings[row.key])}</span>
            <span class="pct">{settings[row.key] * 10}%</span>
          {:else if row.kind === 'toggle'}
            <span class={{ off: !settings[row.key] }}>{settings[row.key] ? T.on : T.off}</span>
          {:else if row.kind === 'lang'}
            {T.langName}
          {/if}
        </span>
        <span class="key">{row.kind === 'toggle' || row.kind === 'lang' ? row.shortcut : ''}</span>
      </li>
    {/each}
  </ul>
  <p class="nav">{T.menuNav}</p>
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
    display: grid;
    grid-template-columns: 1.2em 1fr auto 2em;
    align-items: center;
    gap: 8px;
    padding: 7px 10px;
    font-size: 16px;
    opacity: 0.65;
    border-radius: 4px;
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

  .nav {
    margin-top: 20px;
    font-size: 12px;
    opacity: 0.7;
    white-space: pre-wrap;
    text-align: center;
  }
</style>
