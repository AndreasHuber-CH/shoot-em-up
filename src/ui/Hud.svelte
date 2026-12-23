<script lang="ts">
  import { ui } from '../game/ui.svelte';
  import { SKIP_LEVEL_ENABLED } from '../game/world';

  const fmt = (n: number) => n.toString().padStart(7, '0');
</script>

<div class="hud">
  {#if ui.state === 'playing' || ui.state === 'paused'}
    <div class="top">
      <div>
        <div class="label">SCORE</div>
        <div class="value">{fmt(ui.score)}</div>
      </div>
      <div class="center">
        <div class="label">LEVEL</div>
        <div class="value">{ui.level}</div>
      </div>
      <div class="right">
        <div class="label">LIVES</div>
        <div class="value lives">{'▲'.repeat(Math.max(0, ui.lives))}</div>
      </div>
    </div>
  {/if}

  {#if ui.state === 'menu'}
    <div class="overlay">
      <h1>SHOOT 'EM UP</h1>
      <p class="blink">Press SPACE to start</p>
      <p class="help">Move: WASD / Arrows &nbsp;·&nbsp; Shoot: SPACE &nbsp;·&nbsp; Pause: P &nbsp;·&nbsp; Bloom: B &nbsp;·&nbsp; Sound: M &nbsp;·&nbsp; Music: N</p>
      {#if SKIP_LEVEL_ENABLED}
        <p class="help dev">Dev: TAB skips to the next level</p>
      {/if}
    </div>
  {:else if ui.state === 'paused'}
    <div class="overlay">
      <h2>PAUSED</h2>
      <p>Press P to continue</p>
    </div>
  {:else if ui.state === 'gameover'}
    <div class="overlay">
      <h2>GAME OVER</h2>
      <p class="score">{fmt(ui.score)}</p>
      <p class="blink">Press SPACE to play again</p>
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

  .score {
    font-size: 28px;
    font-weight: bold;
  }

  .help {
    margin-top: 24px;
    font-size: 13px;
    opacity: 0.75;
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
