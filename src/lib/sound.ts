/**
 * A tiny dependency-free chime played when a timer session finishes.
 * Uses the Web Audio API directly — no assets, no libraries.
 */

type ChimeKind = "focus" | "break";

/** Two-note cues; focus sounds brighter than break. */
const TONES: Record<ChimeKind, number[]> = {
  focus: [660, 880],
  break: [440, 550],
};

export function playChime(kind: ChimeKind): void {
  if (typeof window === "undefined") return;
  try {
    const AudioCtor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtor) return;
    const ctx = new AudioCtor();
    const start = ctx.currentTime;

    TONES[kind].forEach((frequency, index) => {
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      const at = start + index * 0.18;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.18, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.5);
      oscillator.connect(gain);
      gain.connect(ctx.destination);
      oscillator.start(at);
      oscillator.stop(at + 0.55);
    });

    window.setTimeout(() => void ctx.close().catch(() => undefined), 1_500);
  } catch (err) {
    console.warn("[aerotask] could not play the timer chime:", err);
  }
}
