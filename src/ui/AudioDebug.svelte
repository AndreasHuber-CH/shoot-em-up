<!--
  Audio diagnostics, shown when the URL contains ?debug.
  "lag" is how far the audio clock has fallen behind real time: it grows when the audio
  thread can't keep up, or when the browser stops the audio output.
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import { sfx } from '../audio/sfx';
  import { voiceStats } from '../audio/voices';

  const TICK_MS = 250;
  /** Ignore smaller jumps: the audio clock advances in buffer-sized steps. */
  const STALL_MS = 150;

  let status = $state('locked (tap to start)');
  let voices = $state(0);
  let peak = $state(0);
  let latency = $state(0);
  let lag = $state(0);
  let log = $state<string[]>([]);

  onMount(() => {
    const began = performance.now();
    let best: number | undefined; // smallest (real time - audio time) seen
    let lastLag = 0;

    const note = (text: string) => {
      const s = Math.round((performance.now() - began) / 1000);
      log = [`${s}s ${text}`, ...log].slice(0, 6);
    };

    const timer = setInterval(() => {
      const ctx = sfx.graph?.ctx;
      if (!ctx) return;
      if (ctx.state !== status) {
        status = ctx.state;
        note(status);
      }
      voices = voiceStats.active;
      peak = Math.max(peak, voices);
      latency = Math.round((ctx.baseLatency + (ctx.outputLatency || 0)) * 1000);

      // The clock is meant to stand still while suspended: measure afresh afterwards.
      if (ctx.state !== 'running' || document.hidden) {
        best = undefined;
        lastLag = 0;
        return;
      }
      const offset = performance.now() - ctx.currentTime * 1000;
      best = Math.min(best ?? offset, offset);
      lag = Math.round(offset - best);
      if (lag - lastLag > STALL_MS) note(`stall ${lag - lastLag}ms`);
      lastLag = lag;
    }, TICK_MS);
    return () => clearInterval(timer);
  });
</script>

<pre>audio   {status}
voices  {voices} (peak {peak})
latency {latency}ms
lag     {lag}ms
{log.join('\n')}</pre>

<style>
  pre {
    position: fixed;
    left: 8px;
    bottom: calc(8px + env(safe-area-inset-bottom));
    z-index: 100;
    margin: 0;
    padding: 6px 8px;
    font: 11px/1.4 monospace;
    color: #9f9;
    background: rgba(0, 0, 0, 0.7);
    pointer-events: none;
  }
</style>
