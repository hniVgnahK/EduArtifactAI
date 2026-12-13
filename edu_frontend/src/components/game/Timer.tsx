interface TimerProps { durationSeconds: number; timeLeft: number }

/** Countdown ring follows the existing emerald/amber/magenta design reference. */
export default function Timer({ durationSeconds, timeLeft }: TimerProps) {
  const ratio = Math.max(0, Math.min(1, timeLeft / Math.max(1, durationSeconds)));
  const color = ratio > 0.5 ? 'text-tertiary' : ratio > 0.25 ? 'text-amber-600' : 'text-secondary';
  return <div role="timer" aria-label={`${timeLeft} giây còn lại`} className={`relative h-20 w-20 shrink-0 ${color}`}>
    <svg viewBox="0 0 80 80" className="h-full w-full -rotate-90" aria-hidden="true"><circle cx="40" cy="40" r="34" fill="none" stroke="currentColor" strokeWidth="6" className="opacity-15" /><circle cx="40" cy="40" r="34" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeDasharray={2 * Math.PI * 34} strokeDashoffset={2 * Math.PI * 34 * (1 - ratio)} /></svg>
    <span className="absolute inset-0 flex items-center justify-center font-rubik text-headline-sm tabular-nums">{timeLeft}s</span>
  </div>;
}
