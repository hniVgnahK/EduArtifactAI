interface ScoreBoardProps {
  score: number;
  streak: number;
  questionNumber: number;
  totalQuestions: number;
  lastAnswerCorrect?: boolean | null;
}

/**
 * Bang diem hien thi diem hien tai, streak va progress trong Speed Quiz.
 */
export default function ScoreBoard({
  score,
  streak,
  questionNumber,
  totalQuestions,
  lastAnswerCorrect,
}: ScoreBoardProps) {
  const progressPercentage = (questionNumber / totalQuestions) * 100;

  return (
    <div className="bg-white rounded-xl shadow-lg p-4 max-w-2xl w-full mx-auto mb-6">
      <div className="flex justify-between items-center mb-3">
        <div className="flex items-center gap-6">
          <div>
            <p className="text-xs text-gray-500 uppercase">Score</p>
            <p className="text-2xl font-bold text-primary-600 tabular-nums">{score}</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-2xl">🔥</span>
            <div>
              <p className="text-xs text-gray-500 uppercase">Streak</p>
              <p className="text-2xl font-bold text-orange-500 tabular-nums">{streak}</p>
            </div>
          </div>
        </div>

        {lastAnswerCorrect === true && (
          <div className="text-green-500 font-semibold text-lg animate-pulse">
            +{score > 0 ? 'Correct!' : ''}
          </div>
        )}
        {lastAnswerCorrect === false && (
          <div className="text-red-500 font-semibold text-lg">Wrong</div>
        )}
      </div>

      {/* Progress bar */}
      <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
        <div
          className="h-2 bg-gradient-to-r from-primary-500 to-secondary-500 rounded-full transition-all duration-500"
          style={{ width: `${progressPercentage}%` }}
        />
      </div>
      <p className="text-xs text-gray-500 mt-1 text-right">
        {questionNumber} / {totalQuestions}
      </p>
    </div>
  );
}