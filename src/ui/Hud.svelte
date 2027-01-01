<script lang="ts">
  import { COLORS, LIFE_BONUS, MODE_LIST, MULTIPLIER, POWERUP_COLORS, WEAPON_LEVELS } from '../game/config';
  import { fullscreen } from '../game/fullscreen.svelte';
  import { i18n, keys, t } from '../game/i18n.svelte';
  import type { BossRank } from '../game/entities';
  import type { Input } from '../game/input';
  import { LOOKS } from '../game/worlds';
  import { ui } from '../game/ui.svelte';
  import { applyUpdate, keepsRound, update } from '../game/update.svelte';
  import { SKIP_ENABLED, type World } from '../game/world';
  import { currentPlayer, leaderboard, percentOf, players, selectMode, selectPlayer, type Player } from '../game/players.svelte';
  import Leaderboard from './Leaderboard.svelte';
  import ModePicker from './ModePicker.svelte';
  import { MODE_COLORS } from './modes';
  import PlayerForm from './PlayerForm.svelte';
  import PlayerPicker from './PlayerPicker.svelte';
  import { press } from './press';
  import Settings from './Settings.svelte';
  import { versionText } from './version';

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
      kv(T.effects, 'M'),
      kv(T.music, 'N'),
      kv(T.language, 'L'),
      ...(fullscreen.supported ? [kv(T.fullscreen, 'F')] : []),
    ].join('  ·  '),
  );

  const version = $derived(versionText());

  /** On-screen buttons that act like their key. */
  const tapKey = (code: string) => press(() => input.press(code));

  /**
   * For buttons that start or end something: these act on a full click (press and release on the
   * button), so a swipe across the screen can't trigger them. This keeps them from taking the
   * keyboard focus, where ENTER or SPACE would click them again.
   */
  const noFocus = (e: PointerEvent) => e.preventDefault();

  /**
   * For buttons that lead into the game: whoever clicks them probably steers with the mouse. So go
   * on only once it's captured, or the ship would be without control.
   */
  async function play(code: string) {
    if (ui.touch) return input.press(code);
    const before = world.state;
    await input.captureMouse();
    if (world.state === before && ui.active && !dialog) input.press(code);
    else if (world.state !== 'playing') input.releaseMouse();
  }

  const inRound = $derived(ui.state === 'playing' || ui.state === 'paused');
  const lost = $derived(ui.state === 'gameover' && !ui.won);
  const player = $derived(currentPlayer());
  const bossName = (rank: BossRank) => LOOKS[ui.worldIndex].bosses[rank].name[i18n.lang];
  /** Points missing to the player's best score; negative after a new record. */
  const missing = $derived(leaderboard.previousBest - ui.score);
  const ofBest = $derived(percentOf(ui.score, leaderboard.previousBest));
  /** The same score as the lowest one isn't enough for the leaderboard, so this never says 100%. */
  const ofTop = $derived(leaderboard.toBeat > 0 ? Math.min(99, percentOf(ui.score, leaderboard.toBeat)) : 0);

  /** The update would end the paused round. */
  const losesRound = $derived(!keepsRound(ui.mode));

  /** The pause screen asks whether to really end the round. */
  let confirmEnd = $state(false);
  $effect(() => {
    if (ui.state !== 'paused') confirmEnd = false;
  });

  /** Dialog on top of the menu. */
  let dialog = $state<{ kind: 'player'; player?: Player } | { kind: 'scores' } | { kind: 'settings' } | null>(null);
  const closeDialog = () => (dialog = null);
  const openSettings = () => (dialog = { kind: 'settings' });
  const editPlayer = (player?: Player) => (dialog = { kind: 'player', player });
  $effect(() => {
    world.dialogOpen = dialog !== null;
  });
  $effect(() => {
    world.nextMode = player.mode;
  });

  /** Select the next (1) or previous (-1) player, starting over at the end. */
  function switchPlayer(step: number) {
    const { list } = players;
    const i = list.findIndex((p) => p.id === player.id);
    selectPlayer(list[(i + step + list.length) % list.length].id);
  }

  /** Choose a harder (1) or easier (-1) difficulty. */
  function switchMode(step: number) {
    const mode = MODE_LIST[MODE_LIST.indexOf(player.mode) + step];
    if (mode) selectMode(mode);
  }

  function onKeyDown(e: KeyboardEvent) {
    if (dialog?.kind === 'scores' && ['Escape', 'Enter', 'Space'].includes(e.code)) {
      input.consume(e.code); // so it doesn't also start the game
      closeDialog();
    } else if (ui.state === 'menu' && ui.menuReady && !dialog) {
      if (e.code === 'ArrowLeft') switchPlayer(-1);
      if (e.code === 'ArrowRight') switchPlayer(1);
      if (e.code === 'ArrowUp') switchMode(1);
      if (e.code === 'ArrowDown') switchMode(-1);
      if (e.code === 'Escape' && !e.repeat) openSettings();
      if (e.key.toLowerCase() === 'u' && update.available) applyUpdate();
    } else if (ui.state === 'paused' && !ui.settingsOpen) {
      if (e.key.toLowerCase() === 'q') confirmEnd = true;
      else if (e.key.toLowerCase() === 'u' && !e.repeat && !confirmEnd && update.available) applyUpdate();
      else if (confirmEnd && e.code === 'Enter') {
        input.consume(e.code); // so it doesn't also open the settings
        world.endRound();
      }
    }
  }
</script>

<svelte:window onkeydown={onKeyDown} />

<div class={{ hud: true, still: !ui.active }}>
  {#if inRound || ui.ending}
    <div class="top">
      <div>
        <div class="label">{T.score}</div>
        <div class="value">{fmt(ui.score)}</div>
        <div class="weapon" role="img" aria-label={`${T.weapon} ${ui.weapon + 1}`}>
          {#each WEAPON_LEVELS as _, i (i)}
            <span class={{ on: i <= ui.weapon }}></span>
          {/each}
        </div>
        {#if ui.multiplier > 1}
          <div class="bonus" role="img" aria-label={`${T.multiplier} ×${ui.multiplier}`} style:color={css(POWERUP_COLORS.double)}>
            <!-- Re-created on every ×2, which restarts its animation. -->
            {#key ui.doubles}
              <span class="multiplier">×{ui.multiplier.toFixed(1)}</span>
            {/key}
            <!-- Every ×2 adds the same length. -->
            <span class="bonus-bar">
              <span class="bonus-fill" style:transform={`scaleX(${Math.log2(ui.multiplier) / Math.log2(MULTIPLIER.max)})`}></span>
            </span>
          </div>
        {/if}
      </div>
      <div class="center">
        <div class="label"><span style:color={MODE_COLORS[ui.mode]}>{T.modes[ui.mode]}</span> · {T.level}</div>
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

  {#if inRound}
    <!-- Re-created on every level change, which restarts its fade in/out animation. -->
    {#key ui.level}
      <div class={{ banner: true, hidden: ui.state === 'paused' }}>
        <div class="banner-level">{T.level} {ui.level}</div>
        <div class="banner-world">{LOOKS[ui.worldIndex].name[i18n.lang]}</div>
      </div>
    {/key}
  {/if}

  {#if inRound || ui.ending}
    {#if ui.boss}
      <div class="boss">
        <div class="boss-name">{bossName(ui.boss)}</div>
        <div class="boss-bar"><div class="boss-health" style:transform={`scaleX(${ui.bossHealth})`}></div></div>
      </div>
    {:else if ui.bossWarning && inRound}
      <div class={{ warning: true, hidden: ui.state === 'paused' }}>
        <div class="warning-title">⚠ {T.warning} ⚠</div>
        <div class="warning-name">{bossName(ui.bossWarning)}</div>
      </div>
    {/if}
  {/if}

  <!-- These messages stay in place (hidden) while paused, or they would play again afterwards. -->
  {#if (inRound || (ui.ending && ui.won)) && ui.pickupCount > 0}
    <!-- Re-created on every pickup, which restarts its animation. -->
    {#key ui.pickupCount}
      <div class={{ pickup: true, hidden: ui.state === 'paused' }} style:--glow={css(POWERUP_COLORS[ui.lastPickup])}>{T.pickup[ui.lastPickup]}</div>
    {/key}
  {/if}

  {#if inRound && ui.livesLost > 0}
    <!-- Re-created on every lost life, which restarts its animations. -->
    {#key ui.livesLost}
      <div class={{ 'life-lost': true, hidden: ui.state === 'paused' }} style:color={css(COLORS.lifeLost)}>
        <div class="danger"></div>
        <div class="life-lost-text">
          <div>{T.lifeLost}</div>
          <div class="ships"><span>{'▲'.repeat(Math.max(0, ui.lives))}</span><span class="gone">▲</span></div>
        </div>
      </div>
    {/key}
  {/if}

  {#if ui.ending}
    {#if !ui.won}
      <div class="danger" style:color={css(COLORS.lifeLost)}></div>
    {/if}
  {/if}
  <!-- After the last boss, VICTORY shows while the round still goes on. -->
  {#if ui.endingTitle}
    <div class={{ ending: true, hidden: ui.state === 'paused' }}>
      <h2 class={{ lost }}>{lost ? T.gameOver : T.victory}</h2>
      {#if ui.won}
        <p>{kv(T.livesBonus, `${ui.lives} × ${LIFE_BONUS}`)}</p>
      {/if}
    </div>
  {/if}

  {#if dialog?.kind === 'settings'}
    <Settings {input} onclose={closeDialog} />
  {:else if ui.state === 'menu'}
    <!-- Inert at first, so a double tap on the button that led here doesn't press anything. -->
    <div class="overlay" inert={!ui.menuReady}>
      <h1>SHOOT 'EM UP</h1>
      <p class="who">{T.whoPlays}{!ui.touch && players.list.length > 1 ? '  ← →' : ''}</p>
      <PlayerPicker onedit={editPlayer} />
      <ModePicker selected={player.mode} onselect={selectMode} />
      {#if !ui.touch}
        <p class="mode-hint">{T.difficulty}  ↓ ↑</p>
      {/if}
      <button class="btn play" onpointerdown={noFocus} onclick={() => play('Enter')}>
        <span class="play-label">▶ {T.play}</span>
        <span class="play-name">{player.avatar} {player.name}</span>
      </button>
      {#if !ui.touch}
        <p class="sub">{T.pressStart}</p>
      {/if}
      <div class="menu-row">
        <button class="menu-btn" onpointerdown={press(() => (dialog = { kind: 'scores' }))}>🏆 {T.leaderboard}</button>
        <button class="menu-btn" onpointerdown={press(openSettings)}>
          ⚙ {T.openSettingsBtn}{ui.touch ? '' : ' (ESC)'}
        </button>
      </div>
      <!-- The offer takes the place of the help, since small phones have no room for both. -->
      {#if update.available}
        <button class="btn update" onpointerdown={noFocus} onclick={applyUpdate}>
          🔄 {T.updateAvailable}{ui.touch ? '' : ' (U)'}
        </button>
      {:else}
        <p class="help">{ui.touch ? T.touchHelp : help}</p>
        {#if !ui.touch}
          <p class="help">{T.mouseHelp}</p>
        {/if}
      {/if}
      {#if SKIP_ENABLED && !ui.touch}
        <p class="help dev">{T.devSkip}</p>
      {/if}
      {#if version}
        <p class="version">{kv(T.version, version)}</p>
      {/if}
    </div>
  {:else if ui.state === 'paused' && ui.settingsOpen}
    <Settings {input} onclose={() => (world.settingsOpen = false)} />
  {:else if ui.state === 'paused' && confirmEnd}
    <div class="overlay">
      <h2 class="question">{T.confirmEnd}</h2>
      <p>{T.scoreCounts}</p>
      <button class="btn danger-btn" onpointerdown={noFocus} onclick={() => world.endRound()}>
        {T.endRound}{ui.touch ? '' : ' (ENTER)'}
      </button>
      <button class="btn" onpointerdown={noFocus} onclick={() => play('KeyP')}>
        {T.keepPlaying}{ui.touch ? '' : ' (ESC)'}
      </button>
    </div>
  {:else if ui.state === 'paused'}
    <div class="overlay">
      <h2>{T.paused}</h2>
      <p class="mode" style:color={MODE_COLORS[ui.mode]}>{T.modes[ui.mode]}</p>
      <button class="btn" onpointerdown={noFocus} onclick={() => play('KeyP')}>{T.resume}{ui.touch ? '' : ' (P)'}</button>
      <button class="btn" onpointerdown={noFocus} onclick={() => input.press('Enter')}>
        {T.openSettingsBtn}{ui.touch ? '' : ' (ENTER)'}
      </button>
      <button class="btn danger-btn" onpointerdown={noFocus} onclick={() => (confirmEnd = true)}>
        {T.endRound}{ui.touch ? '' : ' (Q)'}
      </button>
      <div class="offer">
        {#if update.available}
          <button class={['btn', 'update', { 'danger-btn': losesRound }]} onpointerdown={noFocus} onclick={applyUpdate}>
            🔄 {T.updateAvailable}{ui.touch ? '' : ' (U)'}
          </button>
          <p class={{ loses: losesRound }}>{losesRound ? `⚠ ${T.updateLosesRound}` : T.updateKeepsRound}</p>
        {/if}
      </div>
    </div>
  {:else if ui.state === 'gameover' && !ui.ending}
    <div class="overlay results">
      <h2>{ui.won ? T.victory : T.gameOver}</h2>
      <p class="result-name">{player.avatar} {player.name}</p>
      <p class="result">{T.level} {ui.level} · <span class="score">{fmt(ui.score)}</span></p>
      {#if ui.won}
        <p class="best">{kv(T.livesBonus, `${ui.lives} × ${LIFE_BONUS}`)}</p>
      {/if}
      {#if missing < 0}
        <p class="best new">⭐ {T.newBest} ⭐</p>
      {:else if leaderboard.previousBest > 0}
        <div class="shares">
          <p><b>{ofBest}%</b>{T.ofBest}</p>
          <!-- Only if it's the closer goal: a new personal best always makes the leaderboard. -->
          {#if ofTop > ofBest}
            <p><b>{ofTop}%</b>{T.ofTop}</p>
          {/if}
        </div>
      {/if}
      <Leaderboard initial={ui.mode} />
      <button class="btn next" disabled={!ui.menuReady} onpointerdown={noFocus} onclick={() => input.press('Enter')}>
        {T.next}
      </button>
      {#if !ui.touch}
        <p class="sub">{T.pressNext}</p>
      {/if}
    </div>
  {/if}

  {#if dialog?.kind === 'player'}
    <PlayerForm player={dialog.player} {input} onclose={closeDialog} />
  {:else if dialog?.kind === 'scores'}
    <div class="overlay scores" role="dialog" tabindex="-1" onpointerdown={press(closeDialog)}>
      <h2>{T.leaderboard}</h2>
      <Leaderboard initial={player.mode} switchable />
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

  .still :global(*) {
    animation-play-state: paused !important;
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

  .bonus {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 6px;
  }

  .multiplier {
    min-width: 2.4em;
    font-variant-numeric: tabular-nums;
    font-size: 22px;
    font-weight: bold;
    line-height: 1;
    animation: bonus 0.3s ease-out;
  }

  @keyframes bonus {
    0% {
      transform: scale(1.6);
    }
    100% {
      transform: none;
    }
  }

  .bonus-bar {
    width: 44px;
    height: 5px;
    overflow: hidden;
    background: rgba(255, 255, 255, 0.2);
    border-radius: 2px;
  }

  .bonus-fill {
    display: block;
    height: 100%;
    background: currentColor;
    transform-origin: left;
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

  .results {
    animation: appear 0.5s ease-out;
  }

  @keyframes appear {
    0% {
      opacity: 0;
    }
  }

  .ending {
    position: absolute;
    top: 36%;
    left: 0;
    right: 0;
    text-align: center;
    animation: ending 0.7s ease-out;
    will-change: transform, opacity;
  }

  .ending h2 {
    font-size: clamp(40px, 11vmin, 88px);
  }

  .ending .lost {
    color: #fff;
    text-shadow:
      0 0 10px #ff1f3d,
      0 0 34px #ff1f3d;
  }

  @keyframes ending {
    0% {
      opacity: 0;
      transform: scale(1.8);
    }
    100% {
      opacity: 1;
      transform: none;
    }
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

  .btn:disabled {
    opacity: 0.3;
  }

  .danger-btn {
    background: rgba(255, 31, 61, 0.14);
    border-color: rgba(255, 31, 61, 0.7);
  }

  .question {
    font-size: clamp(24px, 6vmin, 44px);
  }

  .who {
    white-space: pre-wrap; /* keeps the double space before the arrows */
    margin: 0 0 4px;
    font-size: 16px;
    opacity: 0.8;
  }

  .mode {
    font-weight: bold;
  }

  .mode-hint {
    white-space: pre-wrap;
    margin: 0 0 4px;
    font-size: 12px;
    opacity: 0.7;
  }

  .play {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    max-width: 88%;
    background: rgba(255, 242, 122, 0.16);
    border: 2px solid #fff27a;
    border-radius: 10px;
  }

  .play-label {
    font-size: 24px;
    font-weight: bold;
    color: #fff27a;
  }

  .play-name {
    font-size: 16px;
  }

  .next {
    margin-top: 16px;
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

  .result-name {
    margin: 0;
  }

  .result {
    margin: 0 0 4px;
  }

  .best {
    margin: 0 0 10px;
    font-size: 13px;
  }

  .shares {
    display: flex;
    justify-content: center;
    gap: 24px;
    margin: 0 0 6px;
  }

  .shares p {
    margin: 0;
    font-size: 12px;
    letter-spacing: 0.02em;
    text-align: center;
  }

  .shares b {
    display: block;
    font-size: 24px;
    line-height: 1.1;
    color: #fff27a;
  }

  .best.new {
    font-size: 18px;
    font-weight: bold;
    color: #fff27a;
    animation: new-best 0.6s ease-out;
  }

  /* Very small phones: a full leaderboard with its notes needs every pixel. */
  @media (max-width: 350px) {
    .results h2 {
      margin-bottom: 2px;
      font-size: 22px;
    }

    .results .result-name,
    .results .result {
      font-size: 15px;
    }

    .results .shares {
      margin-bottom: 2px;
    }

    .results .shares b {
      font-size: 18px;
    }

    .results :global(.note) {
      margin-top: 2px;
    }

    .results .next {
      margin: 6px 0 0;
      padding: 8px 20px;
    }
  }

  @keyframes new-best {
    0% {
      opacity: 0;
      transform: scale(0.4);
    }
    60% {
      opacity: 1;
      transform: scale(1.2);
    }
    100% {
      transform: none;
    }
  }

  .scores {
    pointer-events: auto;
    background: rgba(5, 4, 12, 0.88);
  }

  .scores .btn {
    margin-top: 20px;
  }

  .menu-row {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 8px;
    margin-top: 10px;
  }

  .menu-btn {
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

  .boss {
    position: absolute;
    top: 54px;
    left: 50%;
    width: min(56%, 420px);
    transform: translateX(-50%);
    text-align: center;
  }

  .boss-name {
    margin-bottom: 2px;
    font-size: 11px;
    font-weight: bold;
    text-transform: uppercase;
  }

  .boss-bar {
    height: 6px;
    overflow: hidden;
    background: rgba(5, 4, 12, 0.5);
    border: 1px solid rgba(255, 255, 255, 0.4);
    border-radius: 5px;
  }

  .boss-health {
    height: 100%;
    background: #ff1f3d;
    transform-origin: left;
  }

  .warning {
    position: absolute;
    top: 30%;
    left: 0;
    right: 0;
    text-align: center;
    font-weight: bold;
    color: #fff;
    text-shadow:
      0 0 6px #ff1f3d,
      0 0 20px #ff1f3d;
  }

  .warning-title {
    font-size: clamp(28px, 7vmin, 48px);
    letter-spacing: 0.2em;
    animation: blink 0.75s ease-in-out infinite;
    will-change: opacity;
  }

  .warning-name {
    margin-top: 6px;
    font-size: clamp(18px, 4vmin, 28px);
    text-transform: uppercase;
  }

  @keyframes blink {
    50% {
      opacity: 0.25;
    }
  }

  .hidden {
    visibility: hidden;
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

  .update {
    margin: 20px 0 0;
    font-size: 15px;
  }

  .update:not(.danger-btn) {
    background: rgba(109, 255, 138, 0.16);
    border-color: #6dff8a;
  }

  /* Always as high as with an update, so the buttons don't move away under a finger when one is found. */
  .offer {
    min-height: 100px;
    text-align: center;
  }

  .offer p {
    font-size: 13px;
  }

  .loses {
    color: #ff8093;
  }

  .version {
    position: absolute;
    bottom: 6px;
    margin: 0;
    font-size: 11px;
    opacity: 0.5;
  }

  .dev {
    margin-top: 4px;
    color: #fff27a;
  }
</style>
