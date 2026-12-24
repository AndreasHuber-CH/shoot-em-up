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

  {#if ui.state === 'playing' || ui.state === 'paused'}
    <!-- Re-created on every level change, which restarts its fade in/out animation. -->
    {#key ui.level}
      <div class="banner">
        <div class="banner-level">LEVEL {ui.level}</div>
        <div class="banner-world">{ui.worldName}</div>
      </div>
    {/key}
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

  .banner {
    position: absolute;
    top: 28%;
    left: 0;
    right: 0;
    text-align: center;
    opacity: 0;
    animation: banner 3.2s ease-out forwards;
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

  @keyframes banner {
    0% {
      opacity: 0;
      transform: translateY(12px) scale(0.96);
      letter-spacing: 0.5em;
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
