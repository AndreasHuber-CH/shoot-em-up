<script lang="ts">
  import { COLORS, POWERUP_COLORS, WEAPON_LEVELS } from '../game/config';
  import { i18n, keys, t } from '../game/i18n.svelte';
  import type { Input } from '../game/input';
  import { THEMES } from '../game/themes';
  import { ui } from '../game/ui.svelte';
  import { SKIP_LEVEL_ENABLED, type World } from '../game/world';
  import type { Player } from '../game/players.svelte';
  import Leaderboard from './Leaderboard.svelte';
  import PlayerForm from './PlayerForm.svelte';
  import PlayerPicker from './PlayerPicker.svelte';
  import { press } from './press';
  import Settings from './Settings.svelte';

  interface Props {
    world: World;
    input: Input;
  }
  const { world, input }: Props = $props();

  const fmt = (n: number) => n.toString().padStart(7, '0');

  const css = (color: number) => `#${color.toString(16).padStart(6, '0')}`;

  const T = $derived(t());
  /** "Move: WASD" with the colon spacing of the current language. */
  const kv = (label: string, key: string) => `${label}${T.colon}${key}`;
  const help = $derived(
    [
      kv(T.move, `${keys.move} / ${T.arrows}`),
      kv(T.shoot, T.space),
      kv(T.pause, 'P'),
      kv(T.bloom, 'B'),
      kv(T.sound, 'M'),
      kv(T.music, 'N'),
      kv(T.language, 'L'),
    ].join('  ·  '),
  );

  /** On-screen buttons that act like their key. */
  const tapKey = (code: string) => press(() => input.press(code));

  /** Dialog on top of the menu or game over screen. */
  let dialog = $state<{ kind: 'player'; player?: Player } | { kind: 'scores' } | null>(null);
  const closeDialog = () => (dialog = null);
  const editPlayer = (player?: Player) => (dialog = { kind: 'player', player });
  $effect(() => {
    world.dialogOpen = dialog !== null;
  });

  function onKeyDown(e: KeyboardEvent) {
    if (dialog?.kind === 'scores' && ['Escape', 'Enter', 'Space'].includes(e.code)) {
      input.consume(e.code); // so it doesn't also start the game
      closeDialog();
    }
  }
</script>

<svelte:window onkeydown={onKeyDown} />

<div class="hud">
  {#if ui.state === 'playing' || ui.state === 'paused'}
    <div class="top">
      <div>
        <div class="label">{T.score}</div>
        <div class="value">{fmt(ui.score)}</div>
        <div class="weapon" role="img" aria-label={`${T.weapon} ${ui.weapon + 1}`}>
          {#each WEAPON_LEVELS as _, i (i)}
            <span class={{ on: i <= ui.weapon }}></span>
          {/each}
        </div>
      </div>
      <div class="center">
        <div class="label">{T.level}</div>
        <div class="value">{ui.level}</div>
      </div>
      <div class="right">
        <div class="label">{T.lives}</div>
        <div class="value lives">{'▲'.repeat(Math.max(0, ui.lives))}</div>
      </div>
    </div>
    {#if ui.touch && ui.state === 'playing'}
      <button class="pause-btn" aria-label={T.pause} onpointerdown={tapKey('KeyP')}>❚❚</button>
    {/if}
  {/if}

  {#if ui.state === 'playing' || ui.state === 'paused'}
    <!-- Re-created on every level change, which restarts its fade in/out animation. -->
    {#key ui.level}
      <div class="banner">
        <div class="banner-level">{T.level} {ui.level}</div>
        <div class="banner-world">{THEMES[ui.themeIndex].name[i18n.lang]}</div>
      </div>
    {/key}
  {/if}

  {#if ui.state === 'playing' && ui.pickupCount > 0}
    <!-- Re-created on every pickup, which restarts its animation. -->
    {#key ui.pickupCount}
      <div class="pickup" style:--glow={css(POWERUP_COLORS[ui.lastPickup])}>{T.pickup[ui.lastPickup]}</div>
    {/key}
  {/if}

  {#if ui.state === 'playing' && ui.livesLost > 0}
    <!-- Re-created on every lost life, which restarts its animations. -->
    {#key ui.livesLost}
      <div class="life-lost" style:color={css(COLORS.lifeLost)}>
        <div class="danger"></div>
        <div class="life-lost-text">
          <div>{T.lifeLost}</div>
          <div class="ships"><span>{'▲'.repeat(Math.max(0, ui.lives))}</span><span class="gone">▲</span></div>
        </div>
      </div>
    {/key}
  {/if}

  {#if ui.state === 'menu'}
    <div class="overlay">
      <h1>SHOOT 'EM UP</h1>
      <PlayerPicker onedit={editPlayer} />
      <p class="blink">{ui.touch ? T.tapStart : T.pressStart}</p>
      <button class="scores-btn" onpointerdown={press(() => (dialog = { kind: 'scores' }))}>🏆 {T.leaderboard}</button>
      <p class="help">{ui.touch ? T.touchHelp : help}</p>
      {#if SKIP_LEVEL_ENABLED && !ui.touch}
        <p class="help dev">{T.devSkip}</p>
      {/if}
    </div>
  {:else if ui.state === 'paused' && ui.settingsOpen}
    <Settings {world} {input} />
  {:else if ui.state === 'paused'}
    <div class="overlay">
      <h2>{T.paused}</h2>
      {#if ui.touch}
        <button class="btn" onpointerdown={tapKey('KeyP')}>{T.resume}</button>
        <button class="btn" onpointerdown={tapKey('Enter')}>{T.openSettingsBtn}</button>
      {:else}
        <p>{T.pressContinue}</p>
        <p class="sub">{T.openSettings}</p>
      {/if}
    </div>
  {:else if ui.state === 'gameover'}
    <div class="overlay">
      <h2>{T.gameOver}</h2>
      <p class="result">{T.level} {ui.level} · <span class="score">{fmt(ui.score)}</span></p>
      <Leaderboard />
      <PlayerPicker onedit={editPlayer} disabled={!ui.tapReady} />
      <p class="blink">{ui.touch ? T.tapRestart : T.pressRestart}</p>
    </div>
  {/if}

  {#if dialog?.kind === 'player'}
    <PlayerForm player={dialog.player} {input} onclose={closeDialog} />
  {:else if dialog?.kind === 'scores'}
    <div class="overlay scores" role="dialog" tabindex="-1" onpointerdown={press(closeDialog)}>
      <h2>{T.leaderboard}</h2>
      <Leaderboard />
      <button class="btn" onpointerdown={press(closeDialog)}>{T.back}</button>
    </div>
  {/if}
</div>

<style>
  .hud {
    position: absolute;
    inset: 0;
    pointer-events: none;
    text-shadow: 0 0 8px rgba(53, 232, 255, 0.8);
    letter-spacing: 0.08em;
  }

  .top {
    display: flex;
    justify-content: space-between;
    padding: 14px 18px;
  }

  .center {
    text-align: center;
  }

  .right {
    text-align: right;
  }

  .label {
    font-size: 11px;
    opacity: 0.7;
  }

  .value {
    font-size: 22px;
    font-weight: bold;
    font-variant-numeric: tabular-nums;
  }

  .lives {
    color: #35e8ff;
  }

  .weapon {
    display: flex;
    gap: 4px;
    margin-top: 6px;
  }

  .weapon span {
    width: 16px;
    height: 5px;
    border-radius: 2px;
    background: rgba(255, 255, 255, 0.2);
  }

  .weapon .on {
    background: #fff27a;
    box-shadow: 0 0 6px rgba(255, 242, 122, 0.7);
  }

  .pickup {
    position: absolute;
    top: 16%;
    left: 0;
    right: 0;
    text-align: center;
    font-size: 20px;
    font-weight: bold;
    letter-spacing: 0.2em;
    color: #fff;
    text-shadow:
      0 0 3px #000,
      0 0 8px var(--glow),
      0 0 18px var(--glow);
    opacity: 0;
    animation: pickup 1.4s ease-out;
  }

  @keyframes pickup {
    0% {
      opacity: 0;
      transform: scale(1.4);
    }
    15% {
      opacity: 1;
      transform: none;
    }
    65% {
      opacity: 1;
    }
    100% {
      opacity: 0;
      transform: translateY(-10px);
    }
  }

  /* Red screen edge. As with all HUD animations, only opacity and transform may change. */
  .danger {
    position: absolute;
    inset: 0;
    background: radial-gradient(ellipse at center, transparent 45%, currentColor 115%);
    opacity: 0;
    animation: danger 1.6s ease-out;
    will-change: opacity;
  }

  @keyframes danger {
    0% {
      opacity: 1;
    }
    100% {
      opacity: 0;
    }
  }

  .life-lost-text {
    position: absolute;
    top: 40%;
    left: 0;
    right: 0;
    text-align: center;
    font-size: clamp(28px, 7vmin, 48px);
    font-weight: bold;
    color: #fff;
    text-shadow:
      0 0 6px #ff1f3d,
      0 0 20px #ff1f3d;
    opacity: 0;
    animation: pickup 1.8s ease-out;
    will-change: transform, opacity;
  }

  .ships {
    color: #35e8ff;
    text-shadow: 0 0 8px currentColor;
  }

  .gone {
    display: inline-block;
    color: #ff1f3d;
    opacity: 0.25;
    animation: gone 1.2s ease-in;
  }

  @keyframes gone {
    0%,
    30% {
      opacity: 1;
      transform: none;
    }
    100% {
      opacity: 0.25;
      transform: scale(0.6);
    }
  }

  .overlay {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    background: rgba(5, 4, 12, 0.45);
    text-align: center;
  }

  h1,
  h2 {
    margin: 0 0 16px;
    font-size: clamp(32px, 8vmin, 64px);
    color: #fff27a;
    text-shadow:
      0 0 12px #ff4fd8,
      0 0 30px #ff4fd8;
  }

  p {
    margin: 6px 0;
    font-size: 18px;
  }

  button {
    pointer-events: auto;
    font: inherit;
    color: inherit;
    letter-spacing: inherit;
    text-shadow: inherit;
    cursor: pointer;
    touch-action: none;
  }

  .btn {
    min-width: 12em;
    margin: 8px 0;
    padding: 12px 20px;
    font-size: 18px;
    background: rgba(53, 232, 255, 0.12);
    border: 1px solid rgba(53, 232, 255, 0.6);
    border-radius: 6px;
  }

  .btn:active {
    background: rgba(53, 232, 255, 0.3);
  }

  .pause-btn {
    position: absolute;
    top: 64px;
    right: 12px;
    width: 44px;
    height: 44px;
    font-size: 14px;
    background: rgba(5, 4, 12, 0.35);
    border: 1px solid rgba(255, 255, 255, 0.3);
    border-radius: 50%;
  }

  .sub {
    font-size: 15px;
    opacity: 0.75;
  }

  .result {
    margin: 0 0 10px;
  }

  .scores {
    pointer-events: auto;
    background: rgba(5, 4, 12, 0.88);
  }

  .scores .btn {
    margin-top: 20px;
  }

  .scores-btn {
    margin-top: 10px;
    padding: 8px 16px;
    font-size: 15px;
    background: rgba(53, 232, 255, 0.12);
    border: 1px solid rgba(53, 232, 255, 0.6);
    border-radius: 6px;
  }

  .score {
    font-size: 26px;
    font-weight: bold;
  }

  .help {
    max-width: 85%;
    white-space: pre-wrap; /* keeps the double spaces around the separators */
    margin-top: 24px;
    font-size: 13px;
    opacity: 0.75;
  }

  .banner {
    position: absolute;
    top: 28%;
    left: 0;
    right: 0;
    text-align: center;
    opacity: 0;
    animation: banner 3.2s ease-out forwards;
    will-change: transform, opacity;
  }

  .banner-level {
    font-size: 16px;
    letter-spacing: 0.4em;
    opacity: 0.8;
  }

  .banner-world {
    margin-top: 6px;
    font-size: clamp(26px, 6vmin, 44px);
    font-weight: bold;
    letter-spacing: 0.15em;
    text-transform: uppercase;
    color: #fff27a;
    text-shadow:
      0 0 12px #ff4fd8,
      0 0 28px #ff4fd8;
  }

  /* Only transform and opacity: anything else (e.g. letter-spacing) redraws the text and its
     blurred glow every frame, which makes phones stutter. */
  @keyframes banner {
    0% {
      opacity: 0;
      transform: translateY(12px) scale(1.2, 0.96);
    }
    15% {
      opacity: 1;
      transform: none;
    }
    75% {
      opacity: 1;
    }
    100% {
      opacity: 0;
      transform: translateY(-8px);
    }
  }

  .dev {
    margin-top: 4px;
    color: #fff27a;
  }

  .blink {
    animation: blink 1.1s steps(2, start) infinite;
  }

  @keyframes blink {
    to {
      visibility: hidden;
    }
  }
</style>
