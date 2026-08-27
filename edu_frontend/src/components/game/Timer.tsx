import { useEffect, useState } from 'react';

interface TimerProps {
  durationSeconds: number;
  onTimeUp: () => void;
  isPaused?: boolean;
}

/**
 * Dong ho dem nguoc cho moi cau hoi Speed Quiz.
 * - Mau xanh: >50% thoi gian
 * - Mau vang: 20-50% thoi gian
 * - Mau do: <20% thoi gian (canh bao)
 */
export default function Timer({ durationSeconds, onTimeUp, isPaused = false }: TimerProps) {
  const [timeLeft, setTimeLeft] = useState(durationSeconds);

  useEffect(() => {
    setTimeLeft(durationSeconds);
  }, [durationSeconds]);

  useEffect(() => {
    if (isPaused) return;
    if (timeLeft <= 0) {
      onTimeUp();
      return;
    }

    const timer = setInterval(() => {
      setTimeLeft((prev) => Math.max(0, prev - 1));
    }, 1000);

    return () => clearInterval(timer);
  }, [timeLeft, isPaused, onTimeUp]);

  const percentage = (timeLeft / durationSeconds) * 100;
  const colorClass =
    percentage > 50
      ? 'text-green-500'
      : percentage > 20
        ? 'text-yellow-500'
        : 'text-red-500';
  const barColor =
    percentage > 50 ? 'bg-green-500' : percentage > 20 ? 'bg-yellow-500' : 'bg-red-500';

  return (
    <div className="w-full">
      <div className="flex justify-between items-center mb-2">
        <span className="text-sm font-medium text-gray-600">Time left</span>
        <span className={`text-3xl font-bold tabular-nums ${colorClass}`}>
          {timeLeft}s
        </span>
      </div>
      <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
        <div
          className={`h-3 rounded-full transition-all duration-1000 ease-linear ${barColor}`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}