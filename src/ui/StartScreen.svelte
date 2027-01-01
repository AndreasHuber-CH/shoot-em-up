<!-- The start screen, and the dialogs it opens: settings, leaderboard and the form for a player. -->
<script lang="ts">
  import { MODE_LIST } from '../game/config';
  import { fullscreenHelps } from '../game/fullscreen';
  import { keys, t } from '../game/i18n.svelte';
  import type { Input } from '../game/input';
  import { currentPlayer, players, selectMode, selectPlayer, type Player } from '../game/players.svelte';
  import { ui } from '../game/ui.svelte';
  import { applyUpdate, update } from '../game/update.svelte';
  import { SKIP_ENABLED, type World } from '../game/world';
  import { labeled } from './format';
  import Leaderboard from './Leaderboard.svelte';
  import ModePicker from './ModePicker.svelte';
  import { play } from './play';
  import PlayerForm from './PlayerForm.svelte';
  import PlayerPicker from './PlayerPicker.svelte';
  import { noFocus, press } from './press';
  import Settings from './Settings.svelte';
  import { versionText } from './version';

  interface Props {
    world: World;
    input: Input;
  }
  const { world, input }: Props = $props();

  const T = $derived(t());
  const player = $derived(currentPlayer());
  const version = $derived(versionText());
  const help = $derived(
    [
      labeled(T.move, `${keys.move} / ${T.arrows}`),
      labeled(T.shoot, T.space),
      labeled(T.pause, 'P'),
      labeled(T.bloom, 'B'),
      labeled(T.effects, 'M'),
      labeled(T.music, 'N'),
      labeled(T.language, 'L'),
      ...(fullscreenHelps() ? [labeled(T.fullscreen, 'F')] : []),
    ].join('  ·  '),
  );

  /** Dialog on top of the menu. */
  let dialog = $state<{ kind: 'player'; player?: Player } | { kind: 'scores' } | { kind: 'settings' } | null>(null);
  const closeDialog = () => (dialog = null);
  const openSettings = () => (dialog = { kind: 'settings' });
  const editPlayer = (player?: Player) => (dialog = { kind: 'player', player });
  $effect(() => {
    world.dialogOpen = dialog !== null;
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
    } else if (ui.menuReady && !dialog) {
      if (e.code === 'ArrowLeft') switchPlayer(-1);
      if (e.code === 'ArrowRight') switchPlayer(1);
      if (e.code === 'ArrowUp') switchMode(1);
      if (e.code === 'ArrowDown') switchMode(-1);
      if (e.code === 'Escape' && !e.repeat) openSettings();
      if (e.key.toLowerCase() === 'u' && update.available) applyUpdate();
    }
  }
</script>

<svelte:window onkeydown={onKeyDown} />

{#if dialog?.kind === 'settings'}
  <Settings {input} onclose={closeDialog} />
{:else}
  <!-- Inert at first, so a double tap on the button that led here doesn't press anything. -->
  <div class="screen" inert={!ui.menuReady}>
    <h1 class="headline">SHOOT 'EM UP</h1>
    <p class="who">{T.whoPlays}{!ui.touch && players.list.length > 1 ? '  ← →' : ''}</p>
    <PlayerPicker onedit={editPlayer} />
    <ModePicker selected={player.mode} onselect={selectMode} />
    {#if !ui.touch}
      <p class="mode-hint">{T.difficulty}  ↓ ↑</p>
    {/if}
    <button class="btn play" onpointerdown={noFocus} onclick={() => play(world, input, 'Enter')}>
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
      <p class="version">{labeled(T.version, version)}</p>
    {/if}
  </div>
{/if}

{#if dialog?.kind === 'player'}
  <PlayerForm player={dialog.player} {input} onclose={closeDialog} />
{:else if dialog?.kind === 'scores'}
  <div class="screen scores" role="dialog" tabindex="-1" onpointerdown={press(closeDialog)}>
    <h2 class="headline">{T.leaderboard}</h2>
    <Leaderboard initial={player.mode} switchable />
    <button class="btn" onpointerdown={press(closeDialog)}>{T.back}</button>
  </div>
{/if}

<style>
  .who {
    white-space: pre-wrap; /* keeps the double space before the arrows */
    margin: 0 0 4px;
    font-size: 16px;
    opacity: 0.8;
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

  .help {
    max-width: 85%;
    white-space: pre-wrap; /* keeps the double spaces around the separators */
    margin-top: 24px;
    font-size: 13px;
    opacity: 0.75;
  }

  .dev {
    margin-top: 4px;
    color: #fff27a;
  }

  .version {
    position: absolute;
    bottom: 6px;
    margin: 0;
    font-size: 11px;
    opacity: 0.5;
  }

  .scores {
    pointer-events: auto;
    background: rgba(5, 4, 12, 0.88);
  }

  .scores .btn {
    margin-top: 20px;
  }
</style>
