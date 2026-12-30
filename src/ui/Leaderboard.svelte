<!-- The top 10 on this device, one list per difficulty. Scores from older versions of the game are grayed out. -->
<script lang="ts">
  import { MODE_LIST, type Mode } from '../game/config';
  import { t } from '../game/i18n.svelte';
  import { isCurrent, leaderboard } from '../game/players.svelte';
  import ModePicker from './ModePicker.svelte';
  import { MODE_COLORS } from './modes';

  interface Props {
    /** The difficulty to show first. */
    initial: Mode;
    /** Buttons (and the left and right keys) to switch to the other difficulties. */
    switchable?: boolean;
  }
  const { initial, switchable = false }: Props = $props();

  const T = $derived(t());
  // svelte-ignore state_referenced_locally
  let mode = $state(initial);
  const entries = $derived(leaderboard.entries.filter((e) => e.mode === mode));

  function onKeyDown(e: KeyboardEvent) {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.code];
    if (!switchable || !step) return;
    mode = MODE_LIST[(MODE_LIST.indexOf(mode) + step + MODE_LIST.length) % MODE_LIST.length];
  }
</script>

<svelte:window onkeydown={onKeyDown} />

{#if switchable}
  <ModePicker selected={mode} onselect={(m) => (mode = m)} small />
{:else}
  <p class="title">{T.leaderboard} · <span style:color={MODE_COLORS[mode]}>{T.modes[mode]}</span></p>
{/if}

{#if entries.length === 0}
  <p class="note">{T.noScores}</p>
{:else}
  <ol>
    {#each entries as e, i (e.id)}
      <li class={{ old: !isCurrent(e), latest: e.id === leaderboard.latestId }}>
        <span class="rank">{i + 1}</span>
        <span>{e.avatar}</span>
        <span class="name">{e.name}</span>
        <span class="level">{e.won ? '🏆' : `${T.levelShort}${e.level}`}</span>
        <span class="score">{e.score}</span>
      </li>
    {/each}
  </ol>
  {#if !switchable && leaderboard.keptLower}
    <p class="note">{T.bestStays}</p>
  {/if}
  {#if entries.some((e) => !isCurrent(e))}
    <p class="note">{T.oldScores}</p>
  {/if}
{/if}

<style>
  ol {
    list-style: none;
    margin: 0;
    padding: 0;
    width: min(88%, 380px);
    font-size: clamp(13px, 2.4vmin, 17px);
    font-variant-numeric: tabular-nums;
  }

  li {
    display: grid;
    grid-template-columns: 1.6em 1.6em 1fr 3em 5em;
    gap: 6px;
    align-items: center;
    padding: 1px 8px;
    border-radius: 4px;
    text-align: left;
  }

  .latest {
    color: #fff27a;
    background: rgba(255, 242, 122, 0.14);
    box-shadow: inset 0 0 0 1px rgba(255, 242, 122, 0.5);
  }

  .old {
    opacity: 0.45;
    filter: grayscale(1);
  }

  .rank,
  .level,
  .score {
    text-align: right;
  }

  .rank,
  .level {
    opacity: 0.7;
  }

  .score {
    font-weight: bold;
  }

  .name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .title {
    margin: 6px 0;
    font-size: 14px;
    font-weight: bold;
  }

  .note {
    margin: 6px 0 0;
    font-size: 12px;
    opacity: 0.6;
  }
</style>
