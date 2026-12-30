<!-- Dialog to add a player, or to edit or delete an existing one. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { t } from '../game/i18n.svelte';
  import type { Input } from '../game/input';
  import {
    addPlayer,
    AVATARS,
    MAX_NAME_LENGTH,
    players,
    removePlayer,
    updatePlayer,
    type Player,
  } from '../game/players.svelte';
  import { ui } from '../game/ui.svelte';
  import { press } from './press';

  interface Props {
    /** The player to edit; leave out to add a new one. */
    player?: Player;
    input: Input;
    onclose: () => void;
  }
  const { player, input, onclose }: Props = $props();

  const T = $derived(t());
  const unused = AVATARS.find((a) => !players.list.some((p) => p.avatar === a));
  // The form edits a copy; nothing changes until it's saved.
  // svelte-ignore state_referenced_locally
  let name = $state(player?.name ?? '');
  // svelte-ignore state_referenced_locally
  let avatar = $state(player?.avatar ?? unused ?? AVATARS[0]);
  let confirmDelete = $state(false);
  let askedAt = 0;
  /** Milliseconds before the second tap counts, so a double tap doesn't delete anything. */
  const CONFIRM_DELAY = 600;
  let field = $state<HTMLInputElement>();

  onMount(() => {
    // On phones this would pop up the keyboard over the avatars right away.
    if (!ui.touch) field?.focus();
  });

  function save() {
    const trimmed = name.trim();
    if (!trimmed) {
      field?.focus();
      return;
    }
    if (player) updatePlayer(player.id, trimmed, avatar);
    else addPlayer(trimmed, avatar);
    onclose();
  }

  function remove() {
    if (!confirmDelete) {
      confirmDelete = true;
      askedAt = performance.now();
      return;
    }
    if (performance.now() - askedAt < CONFIRM_DELAY) return;
    removePlayer(player!.id);
    onclose();
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.isComposing || (e.code !== 'Enter' && e.code !== 'NumpadEnter' && e.code !== 'Escape')) return;
    e.preventDefault();
    input.consume(e.code); // so ENTER doesn't also start the game
    if (e.code === 'Escape') onclose();
    else save();
  }

  /** While typing, keys must not reach the game: it has shortcuts on letters and blocks WASD. */
  function onFieldKeyDown(e: KeyboardEvent) {
    e.stopPropagation();
    onKeyDown(e);
  }
</script>

<svelte:window onkeydown={onKeyDown} />

<div class="overlay" role="dialog" tabindex="-1" onpointerdown={(e) => e.stopPropagation()}>
  <h2>{player ? T.editPlayer : T.newPlayer}</h2>
  <input
    bind:this={field}
    bind:value={name}
    maxlength={MAX_NAME_LENGTH}
    placeholder={T.name}
    aria-label={T.name}
    autocomplete="off"
    spellcheck="false"
    enterkeyhint="done"
    onkeydown={onFieldKeyDown}
  />
  <div class="avatars">
    {#each AVATARS as a (a)}
      <button
        class={{ selected: a === avatar }}
        aria-label={a}
        aria-pressed={a === avatar}
        onpointerdown={press(() => (avatar = a))}>{a}</button
      >
    {/each}
  </div>
  <div class="actions">
    <button onpointerdown={press(onclose)}>{T.cancel}</button>
    <button class="save" disabled={!name.trim()} onpointerdown={press(save)}>{T.save}</button>
  </div>
  {#if player && players.list.length > 1}
    <button class="delete" onpointerdown={press(remove)}>
      {#if confirmDelete}
        {T.confirmDelete}<span class="warning">⚠ {T.scoresDeleted}</span>
      {:else}
        {T.deletePlayer}
      {/if}
    </button>
  {/if}
</div>

<style>
  .overlay {
    pointer-events: auto;
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 14px;
    background: rgba(5, 4, 12, 0.88);
  }

  h2 {
    margin: 0;
    font-size: clamp(22px, 5vmin, 36px);
    color: #fff27a;
    text-shadow:
      0 0 12px #ff4fd8,
      0 0 30px #ff4fd8;
  }

  input {
    width: 12em;
    padding: 8px 12px;
    font: inherit;
    font-size: 20px; /* below 16px, iOS zooms in when the field is focused */
    text-align: center;
    color: inherit;
    background: rgba(53, 232, 255, 0.1);
    border: 1px solid rgba(53, 232, 255, 0.6);
    border-radius: 6px;
    outline: none;
    /* The page turns selection off, which would block typing in Safari. */
    user-select: text;
    -webkit-user-select: text;
  }

  input:focus {
    box-shadow: 0 0 0 2px rgba(53, 232, 255, 0.4);
  }

  .avatars {
    display: grid;
    grid-template-columns: repeat(8, 38px);
    gap: 5px;
  }

  button {
    font: inherit;
    color: inherit;
    text-shadow: inherit;
    letter-spacing: inherit;
    cursor: pointer;
    touch-action: none;
    background: rgba(53, 232, 255, 0.12);
    border: 1px solid rgba(53, 232, 255, 0.6);
    border-radius: 6px;
  }

  .avatars button {
    height: 38px;
    padding: 0;
    font-size: 21px;
    line-height: 1;
    letter-spacing: 0;
    background: none;
    border: 1px solid transparent;
  }

  .avatars .selected {
    border: 2px solid #35e8ff;
    background: rgba(53, 232, 255, 0.2);
  }

  .actions {
    display: flex;
    gap: 12px;
  }

  .actions button {
    min-width: 7.5em;
    padding: 10px 14px;
    font-size: 16px;
  }

  .save {
    color: #fff27a;
  }

  button:disabled {
    opacity: 0.4;
    cursor: default;
  }

  .delete {
    padding: 6px 12px;
    font-size: 14px;
    color: #ff8f9f;
    background: none;
    border: 0;
  }

  .warning {
    display: block;
    margin-top: 2px;
    font-size: 13px;
  }
</style>
