import Badge from '../ui/Badge';

interface CrosswordScoreBoardProps {
  score: number;
}

/**
 * Crossword Score Board Component
 * Displays only score (no streak) for Crossword game
 */
export default function CrosswordScoreBoard({ score }: CrosswordScoreBoardProps) {
  return (
    <Badge variant="primary" size="md">
      <span className="material-symbols-outlined text-[18px]">star</span>
      <span className="font-rubik text-headline-sm">{score} điểm</span>
    </Badge>
  );
}
