<!-- Who's playing: one button per player, plus buttons to edit the current one and add another. -->
<script lang="ts">
  import { t } from '../game/i18n.svelte';
  import { currentPlayer, MAX_PLAYERS, players, selectPlayer, type Player } from '../game/players.svelte';
  import { press } from './press';

  interface Props {
    /** Open the form for this player, or for a new one. */
    onedit: (player?: Player) => void;
    /** Ignore taps, e.g. right after a game when the finger may still be steering. */
    disabled?: boolean;
  }
  const { onedit, disabled = false }: Props = $props();

  const T = $derived(t());
  const current = $derived(currentPlayer());
</script>

<div class={{ picker: true, disabled }}>
  <div class="row">
    {#each players.list as p (p.id)}
      <button
        class={{ avatar: true, selected: p.id === current.id }}
        aria-label={p.name}
        aria-pressed={p.id === current.id}
        title={p.name}
        onpointerdown={press(() => selectPlayer(p.id))}>{p.avatar}</button
      >
    {/each}
    {#if players.list.length < MAX_PLAYERS}
      <button class="avatar add" aria-label={T.newPlayer} title={T.newPlayer} onpointerdown={press(() => onedit())}>+</button>
    {/if}
  </div>
  <button class="name" aria-label={`${T.editPlayer}: ${current.name}`} onpointerdown={press(() => onedit(current))}>
    {current.name} <span class="pencil">✎</span>
  </button>
</div>

<style>
  .picker {
    max-width: 94%;
    margin: 6px 0;
  }

  .row {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 6px;
  }

  button {
    pointer-events: auto;
    font: inherit;
    color: inherit;
    text-shadow: inherit;
    letter-spacing: inherit;
    cursor: pointer;
    touch-action: none;
  }

  .disabled button {
    pointer-events: none;
  }

  .avatar {
    width: 38px;
    height: 38px;
    padding: 0;
    font-size: 21px;
    line-height: 1;
    letter-spacing: 0;
    background: rgba(5, 4, 12, 0.4);
    border: 1px solid rgba(255, 255, 255, 0.25);
    border-radius: 8px;
    opacity: 0.6;
  }

  .avatar.selected {
    opacity: 1;
    border: 2px solid #35e8ff;
    background: rgba(53, 232, 255, 0.2);
  }

  .add {
    opacity: 1;
    color: #35e8ff;
    border-style: dashed;
  }

  .name {
    margin-top: 2px;
    padding: 4px 12px;
    font-size: 17px;
    font-weight: bold;
    background: none;
    border: 0;
  }

  .pencil {
    font-weight: normal;
    opacity: 0.6;
  }
</style>
