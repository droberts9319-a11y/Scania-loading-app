let ctx: AudioContext | null = null;

export function unlockAudio(): void {
  if (typeof window === "undefined") return;
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return;
  ctx = ctx ?? new AC();
  if (ctx.state === "suspended") void ctx.resume();
}

export function playAlert(level: number): void {
  unlockAudio();
  if (!ctx) return;
  const beeps = [1, 1, 2, 3, 4][Math.max(0, Math.min(4, level))] ?? 2;
  const freq = 620 + level * 90;
  const now = ctx.currentTime;
  for (let i = 0; i < beeps; i++) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "square";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, now + i * 0.28);
    gain.gain.exponentialRampToValueAtTime(0.07, now + i * 0.28 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.28 + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + i * 0.28);
    osc.stop(now + i * 0.28 + 0.2);
  }
  if (typeof navigator !== "undefined" && navigator.vibrate) {
    navigator.vibrate(level >= 3 ? [180, 80, 180, 80, 220] : [120, 60, 120]);
  }
}
