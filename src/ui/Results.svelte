<!-- After a round: the score, how it compares, and the leaderboard. -->
<script lang="ts">
  import { LIFE_BONUS } from '../game/config';
  import { t } from '../game/i18n.svelte';
  import type { Input } from '../game/input';
  import { currentPlayer, leaderboard, percentOf } from '../game/players.svelte';
  import { ui } from '../game/ui.svelte';
  import { labeled, scoreText } from './format';
  import Leaderboard from './Leaderboard.svelte';
  import { noFocus } from './press';

  interface Props {
    input: Input;
  }
  const { input }: Props = $props();

  const T = $derived(t());
  const player = $derived(currentPlayer());
  /** Points missing to the player's best score; negative after a new record. */
  const missing = $derived(leaderboard.previousBest - ui.score);
  const ofBest = $derived(percentOf(ui.score, leaderboard.previousBest));
  /** The same score as the lowest one isn't enough for the leaderboard, so this never says 100%. */
  const ofTop = $derived(leaderboard.toBeat > 0 ? Math.min(99, percentOf(ui.score, leaderboard.toBeat)) : 0);
</script>

<div class="screen results">
  <h2 class="headline">{ui.won ? T.victory : T.gameOver}</h2>
  <p class="result-name">{player.avatar} {player.name}</p>
  <p class="result">{T.level} {ui.level} · <span class="score">{scoreText(ui.score)}</span></p>
  {#if ui.won}
    <p class="best">{labeled(T.livesBonus, `${ui.lives} × ${LIFE_BONUS}`)}</p>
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

<style>
  .results {
    animation: appear 0.5s ease-out;
  }

  @keyframes appear {
    0% {
      opacity: 0;
    }
  }

  .result-name {
    margin: 0;
  }

  .result {
    margin: 0 0 4px;
  }

  .score {
    font-size: 26px;
    font-weight: bold;
  }

  .best {
    margin: 0 0 10px;
    font-size: 13px;
  }

  .best.new {
    font-size: 18px;
    font-weight: bold;
    color: #fff27a;
    animation: new-best 0.6s ease-out;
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

  .next {
    margin-top: 16px;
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
</style>
