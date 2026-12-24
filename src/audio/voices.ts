/** Number of voices (notes, noise bursts, …) currently scheduled or playing, for the ?debug overlay. */
export const voiceStats = { active: 0 };

/**
 * Disconnect a voice's nodes as soon as all its sources have ended. Leaving that to the
 * garbage collector lets finished nodes pile up, which can overload the audio thread on phones.
 */
export function releaseWhenDone(
  sources: AudioScheduledSourceNode[],
  nodes: AudioNode[],
  onRelease?: () => void,
) {
  voiceStats.active++;
  let playing = sources.length;
  const ended = () => {
    if (--playing > 0) return;
    for (const n of sources) n.disconnect();
    for (const n of nodes) n.disconnect();
    voiceStats.active--;
    onRelease?.();
  };
  for (const s of sources) s.onended = ended;
}
