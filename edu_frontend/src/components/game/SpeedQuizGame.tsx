import { useState, useEffect, useCallback, useRef } from 'react';
import { apiService } from '../../services/api';
import { websocketService } from '../../services/websocket';
import type { SpeedQuizQuestion, SpeedQuizGame, Leaderboard } from '../../types';
import Timer from './Timer';
import QuestionCard from './QuestionCard';
import ScoreBoard from './ScoreBoard';
import LeaderboardComponent from './Leaderboard';

interface SpeedQuizGameProps {
  roomCode: string;
  participantId: string;
  playerName: string;
  onExit: () => void;
}

const POINTS_CORRECT = 10;
const POINTS_CORRECT_LAST_SECOND = 5;
const TIME_BETWEEN_QUESTIONS_MS = 1500;

/**
 * Component cha quan ly toan bo Speed Quiz:
 * - Load cau hoi tu backend
 * - Quan ly luot choi, diem, streak
 * - Xu ly timeout va chuyen câu
 * - Hien thi leaderboard khi ket thuc
 */
export default function SpeedQuizGame({
  roomCode,
  participantId,
  playerName,
  onExit,
}: SpeedQuizGameProps) {
  const [questions, setQuestions] = useState<SpeedQuizQuestion[]>([]);
  const [gameInfo, setGameInfo] = useState<{ title: string; timePerQuestion: number } | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [isAnswerLocked, setIsAnswerLocked] = useState(false);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [lastAnswerCorrect, setLastAnswerCorrect] = useState<boolean | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [isGameOver, setIsGameOver] = useState(false);
  const [leaderboard, setLeaderboard] = useState<Leaderboard | null>(null);
  const [isLoadingLeaderboard, setIsLoadingLeaderboard] = useState(false);
  const advanceTimeoutRef = useRef<number | null>(null);

  // Load cau hoi tu backend
  useEffect(() => {
    loadQuestions();
    
    // Setup WebSocket listeners for real-time events
    const handleGameEnded = () => {
      console.log('[SpeedQuiz] Game ended event received');
      setIsGameOver(true);
      fetchLeaderboard();
    };

    const handleScoreUpdate = (data: any) => {
      console.log('[SpeedQuiz] Score update event received:', data);
      // Optionally refresh leaderboard if game is over
      if (isGameOver) {
        fetchLeaderboard();
      }
    };

    websocketService.on('game_ended', handleGameEnded);
    websocketService.on('score_update', handleScoreUpdate);

    return () => {
      if (advanceTimeoutRef.current !== null) {
        clearTimeout(advanceTimeoutRef.current);
      }
      websocketService.off('game_ended', handleGameEnded);
      websocketService.off('score_update', handleScoreUpdate);
    };
  }, [roomCode, isGameOver, fetchLeaderboard]);

  const loadQuestions = async () => {
    try {
      const response = await apiService.getRoomQuestions(roomCode);
      const data = response.data;
      const parsed = JSON.parse(data.contentJson);

      // Handle both formats:
      // - Old: [{"question":...}, ...] (raw array)
      // - New: {"questions": [...]} (object wrapper)
      const questions: SpeedQuizQuestion[] = Array.isArray(parsed)
        ? parsed
        : (parsed.questions || []);

      setQuestions(questions);
      setGameInfo({
        title: data.artifactTitle,
        timePerQuestion: parsed.timePerQuestion || 15,
      });
      setIsLoading(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Khong the tai cau hoi');
      setIsLoading(false);
    }
  };

  const fetchLeaderboard = useCallback(async () => {
    setIsLoadingLeaderboard(true);
    try {
      const response = await apiService.getLeaderboard(roomCode);
      setLeaderboard(response.data);
    } catch (err) {
      console.error('Khong the tai leaderboard:', err);
    } finally {
      setIsLoadingLeaderboard(false);
    }
  }, [roomCode]);

  const submitScoreToBackend = useCallback(
    async (newScore: number, newStreak: number) => {
      try {
        await apiService.updateScore(participantId, {
          scoreIncrease: newScore,
          newStreak,
        });
      } catch (err) {
        console.error('Khong the cap nhat diem:', err);
      }
    },
    [participantId]
  );

  const advanceToNext = useCallback(() => {
    if (advanceTimeoutRef.current !== null) {
      clearTimeout(advanceTimeoutRef.current);
    }
    advanceTimeoutRef.current = window.setTimeout(() => {
      setSelectedAnswer(null);
      setIsAnswerLocked(false);
      setLastAnswerCorrect(null);
      if (currentIndex + 1 >= questions.length) {
        setIsGameOver(true);
        fetchLeaderboard();
      } else {
        setCurrentIndex((prev) => prev + 1);
      }
    }, TIME_BETWEEN_QUESTIONS_MS);
  }, [currentIndex, questions.length, fetchLeaderboard]);

  const handleAnswer = useCallback(
    async (answerIndex: number, timeUsed: number) => {
      if (isAnswerLocked) return;

      const question = questions[currentIndex];
      const isCorrect = answerIndex === question.answer_index;
      const timePerQuestion = gameInfo?.timePerQuestion || 15;

      let scoreIncrease = 0;
      let newStreak = 0;

      if (isCorrect) {
        scoreIncrease = timeUsed >= timePerQuestion - 1 ? POINTS_CORRECT_LAST_SECOND : POINTS_CORRECT;
        newStreak = streak + 1;
      } else {
        scoreIncrease = 0;
        newStreak = 0;
      }

      const finalScore = score + scoreIncrease;

      setSelectedAnswer(answerIndex);
      setIsAnswerLocked(true);
      setLastAnswerCorrect(isCorrect);
      setScore(finalScore);
      setStreak(newStreak);

      await submitScoreToBackend(scoreIncrease, newStreak);

      advanceToNext();
    },
    [isAnswerLocked, questions, currentIndex, gameInfo, streak, score, submitScoreToBackend, advanceToNext]
  );

  const handleTimeUp = useCallback(() => {
    if (isAnswerLocked) return;
    handleAnswer(-1, gameInfo?.timePerQuestion || 15);
  }, [isAnswerLocked, handleAnswer, gameInfo]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary-50 to-secondary-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-primary-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Dang tai cau hoi...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary-50 to-secondary-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-xl shadow-lg p-8 max-w-md w-full text-center">
          <h2 className="text-xl font-semibold text-red-600 mb-4">Loi</h2>
          <p className="text-gray-600 mb-6">{error}</p>
          <button
            onClick={onExit}
            className="py-2 px-6 bg-primary-600 text-white font-medium rounded-lg hover:bg-primary-700 transition"
          >
            Thoat
          </button>
        </div>
      </div>
    );
  }

  // Game Over - hien thi leaderboard
  if (isGameOver) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary-50 to-secondary-50 p-4">
        <div className="max-w-2xl mx-auto pt-8">
          <div className="text-center mb-8">
            <h1 className="text-4xl font-bold text-gray-900 mb-2">Game Over!</h1>
            <p className="text-xl text-gray-600">
              Final score: <span className="font-bold text-primary-600">{score}</span>
            </p>
          </div>

          {isLoadingLeaderboard ? (
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"></div>
            </div>
          ) : leaderboard ? (
            <LeaderboardComponent
              leaderboard={leaderboard}
              currentParticipantName={playerName}
            />
          ) : (
            <div className="text-center text-gray-500">Khong the tai bang xep hang.</div>
          )}

          <div className="text-center mt-8">
            <button
              onClick={onExit}
              className="py-3 px-8 bg-primary-600 text-white font-medium rounded-lg hover:bg-primary-700 transition"
            >
              Thoat game
            </button>
          </div>
        </div>
      </div>
    );
  }

  const currentQuestion = questions[currentIndex];

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 to-secondary-50 p-4">
      <div className="max-w-2xl mx-auto pt-4">
        {/* Header */}
        <div className="text-center mb-4">
          <h1 className="text-xl font-bold text-gray-900">{gameInfo?.title}</h1>
          <p className="text-sm text-gray-500">
            Playing as <span className="font-semibold">{playerName}</span>
          </p>
        </div>

        <ScoreBoard
          score={score}
          streak={streak}
          questionNumber={currentIndex + 1}
          totalQuestions={questions.length}
          lastAnswerCorrect={lastAnswerCorrect}
        />

        <div className="mb-6">
          <Timer
            durationSeconds={gameInfo?.timePerQuestion || 15}
            onTimeUp={handleTimeUp}
            isPaused={isAnswerLocked}
          />
        </div>

        <QuestionCard
          question={currentQuestion}
          questionNumber={currentIndex + 1}
          totalQuestions={questions.length}
          selectedAnswer={selectedAnswer}
          isAnswerLocked={isAnswerLocked}
          onSelectAnswer={(idx) => handleAnswer(idx, 0)}
        />

        <div className="text-center mt-6">
          <button
            onClick={onExit}
            className="text-sm text-gray-500 hover:text-gray-700 underline"
          >
            Thoat game
          </button>
        </div>
      </div>
    </div>
  );
}