import { useState, useEffect, useCallback, useRef } from 'react';
import { apiService } from '../../services/api';
import { websocketService } from '../../services/websocket';
import Badge from '../ui/Badge';
import type { SpeedQuizQuestion, SpeedQuizGame, Leaderboard } from '../../types';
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
  const [timeLeft, setTimeLeft] = useState(15);
  const advanceTimeoutRef = useRef<number | null>(null);
  const timerIntervalRef = useRef<number | null>(null);

  // Geometric icons for answer options
  const getGeometricIcon = (index: number) => {
    const icons = ['▲', '◆', '●', '■'];
    return icons[index] || '●';
  };

  // Answer colors (semantic)
  const getAnswerColor = (index: number, isSelected: boolean, isLocked: boolean, correctIndex: number) => {
    if (!isLocked) {
      const colors = [
        'bg-secondary-container hover:bg-secondary', // Magenta
        'bg-[#06B6D4] hover:bg-[#0891B2]', // Cyan
        'bg-[#F59E0B] hover:bg-[#D97706]', // Amber
        'bg-tertiary-container hover:bg-tertiary', // Emerald
      ];
      return colors[index] || 'bg-surface-container';
    }
    
    // After answer locked
    if (index === correctIndex) {
      return 'bg-tertiary ring-4 ring-white'; // Correct answer - green
    }
    if (isSelected && index !== correctIndex) {
      return 'bg-error ring-4 ring-white'; // Wrong selected answer - red
    }
    return 'bg-surface-container-high opacity-50'; // Other options - dimmed
  };

  // Define fetchLeaderboard before useEffect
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
      if (timerIntervalRef.current !== null) {
        clearInterval(timerIntervalRef.current);
      }
      websocketService.off('game_ended', handleGameEnded);
      websocketService.off('score_update', handleScoreUpdate);
    };
  }, [roomCode, isGameOver, fetchLeaderboard]);

  // Timer countdown
  useEffect(() => {
    if (isLoading || isGameOver || isAnswerLocked) return;

    const duration = gameInfo?.timePerQuestion || 15;
    setTimeLeft(duration);

    if (timerIntervalRef.current !== null) {
      clearInterval(timerIntervalRef.current);
    }

    timerIntervalRef.current = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          handleTimeUp();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (timerIntervalRef.current !== null) {
        clearInterval(timerIntervalRef.current);
      }
    };
  }, [currentIndex, isLoading, isGameOver, isAnswerLocked, gameInfo]);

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
    if (timerIntervalRef.current !== null) {
      clearInterval(timerIntervalRef.current);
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
      <div className="min-h-screen bg-surface font-jakarta flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 mx-auto mb-unit-md rounded-full border-4 border-primary/30 border-t-primary animate-spin"></div>
          <p className="text-body-md text-on-surface-variant">Đang tải câu hỏi...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-surface font-jakarta flex items-center justify-center p-4">
        <div className="bg-surface-container-lowest rounded-3xl shadow-xl p-unit-2xl max-w-md w-full text-center">
          <div className="w-20 h-20 mx-auto mb-unit-md rounded-full bg-error-container flex items-center justify-center">
            <span className="material-symbols-outlined text-error text-[40px]">error</span>
          </div>
          <h2 className="font-rubik text-headline-md text-on-surface mb-unit-sm">Lỗi</h2>
          <p className="font-jakarta text-body-md text-on-surface-variant mb-unit-xl">{error}</p>
          <button
            onClick={onExit}
            className="py-unit-sm px-unit-xl bg-primary text-on-primary font-rubik font-bold rounded-2xl hover:bg-primary-container transition"
          >
            Thoát game
          </button>
        </div>
      </div>
    );
  }

  // Game Over - hien thi leaderboard
  if (isGameOver) {
    return (
      <div className="min-h-screen bg-surface font-jakarta p-4">
        <div className="max-w-2xl mx-auto pt-unit-xl">
          <div className="text-center mb-unit-2xl">
            <div className="inline-block mb-unit-md">
              <div className="text-8xl animate-bounce">🎉</div>
            </div>
            <h1 className="font-rubik text-headline-xl text-on-surface mb-unit-sm">
              Hoàn thành!
            </h1>
            <div className="inline-flex items-center gap-unit-sm">
              <span className="font-jakarta text-body-lg text-on-surface-variant">Điểm của bạn:</span>
              <Badge variant="primary" size="md">
                <span className="material-symbols-outlined text-[18px]">star</span>
                <span className="font-rubik text-headline-md">{score}</span>
              </Badge>
            </div>
          </div>

          {isLoadingLeaderboard ? (
            <div className="text-center py-12">
              <div className="w-16 h-16 mx-auto rounded-full border-4 border-primary/30 border-t-primary animate-spin"></div>
            </div>
          ) : leaderboard ? (
            <LeaderboardComponent
              leaderboard={leaderboard}
              currentParticipantName={playerName}
            />
          ) : (
            <div className="text-center font-jakarta text-body-md text-on-surface-variant">
              Không thể tải bảng xếp hạng.
            </div>
          )}

          <div className="text-center mt-unit-xl">
            <button
              onClick={onExit}
              className="py-unit-md px-unit-2xl bg-primary text-on-primary font-rubik text-label-lg font-bold rounded-2xl hover:bg-primary-container shadow-3d-md shadow-primary-dark hover:-translate-y-0.5 active:translate-y-1 active:shadow-none transition-all ease-bouncy"
            >
              Thoát game
            </button>
          </div>
        </div>
      </div>
    );
  }

  const currentQuestion = questions[currentIndex];
  const timePercent = ((timeLeft / (gameInfo?.timePerQuestion || 15)) * 100);
  
  // SVG circle calculations for countdown ring
  const radius = 60;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (timePercent / 100) * circumference;

  return (
    <div className="min-h-screen bg-surface font-jakarta p-4">
      {/* Ambient background */}
      <div className="fixed -top-24 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-3xl pointer-events-none -z-10"></div>
      <div className="fixed bottom-0 right-1/4 w-80 h-80 bg-secondary-container/20 rounded-full blur-3xl pointer-events-none -z-10"></div>

      <div className="max-w-4xl mx-auto pt-unit-md pb-unit-xl">
        {/* Header */}
        <div className="text-center mb-unit-lg">
          <h1 className="font-rubik text-headline-md text-on-surface mb-unit-xs">
            {gameInfo?.title}
          </h1>
          <div className="flex items-center justify-center gap-unit-sm flex-wrap">
            <Badge variant="neutral" size="sm">
              <span className="material-symbols-outlined text-[14px]">person</span>
              {playerName}
            </Badge>
            <Badge variant="primary" size="sm">
              <span className="material-symbols-outlined text-[14px]">star</span>
              {score} điểm
            </Badge>
            {streak > 0 && (
              <Badge variant="secondary" size="sm">
                <span>🔥</span>
                {streak}x streak
              </Badge>
            )}
          </div>
        </div>

        {/* Countdown ring */}
        <div className="flex justify-center mb-unit-lg">
          <div className="relative">
            <svg className="w-24 h-24 md:w-32 md:h-32 -rotate-90">
              <circle
                cx="48"
                cy="48"
                r={radius}
                stroke="currentColor"
                strokeWidth="8"
                fill="none"
                className={`transition-colors md:hidden ${
                  timePercent > 50 ? 'text-tertiary' :
                  timePercent > 25 ? 'text-[#F59E0B]' :
                  'text-secondary'
                }`}
                strokeDasharray={circumference}
                strokeDashoffset={offset}
                style={{ transition: 'stroke-dashoffset 1s linear' }}
              />
              <circle
                cx="64"
                cy="64"
                r={radius}
                stroke="currentColor"
                strokeWidth="8"
                fill="none"
                className={`transition-colors hidden md:block ${
                  timePercent > 50 ? 'text-tertiary' :
                  timePercent > 25 ? 'text-[#F59E0B]' :
                  'text-secondary'
                }`}
                strokeDasharray={circumference}
                strokeDashoffset={offset}
                style={{ transition: 'stroke-dashoffset 1s linear' }}
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              <span className={`font-rubik text-headline-lg md:text-headline-xl font-extrabold ${
                timePercent > 50 ? 'text-tertiary' :
                timePercent > 25 ? 'text-[#F59E0B]' :
                'text-secondary animate-pulse'
              }`}>
                {timeLeft}
              </span>
            </div>
          </div>
        </div>

        {/* Question card */}
        <div className="bg-surface-container-lowest rounded-3xl p-unit-md md:p-unit-xl mb-unit-lg shadow-xl border border-surface-container-high">
          <div className="flex items-center justify-between mb-unit-md">
            <Badge variant="primary" size="sm">
              Câu {currentIndex + 1}/{questions.length}
            </Badge>
            {lastAnswerCorrect !== null && (
              <Badge variant={lastAnswerCorrect ? 'tertiary' : 'neutral'} size="sm">
                <span className="material-symbols-outlined text-[14px]">
                  {lastAnswerCorrect ? 'check_circle' : 'cancel'}
                </span>
                {lastAnswerCorrect ? 'Đúng!' : 'Sai'}
              </Badge>
            )}
          </div>
          
          <h2 className="font-rubik text-headline-sm md:text-headline-md text-on-surface mb-unit-lg md:mb-unit-xl leading-snug">
            {currentQuestion.question}
          </h2>

          {/* 4-Quadrant Answer Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-unit-sm md:gap-unit-md">
            {currentQuestion.options.map((answer: string, idx: number) => (
              <button
                key={idx}
                onClick={() => !isAnswerLocked && handleAnswer(idx, timeLeft)}
                disabled={isAnswerLocked}
                className={`
                  relative min-h-[44px] p-unit-md md:p-unit-lg rounded-2xl text-left transition-all
                  ${getAnswerColor(idx, selectedAnswer === idx, isAnswerLocked, currentQuestion.answer_index)}
                  ${!isAnswerLocked ? 'hover:scale-102 active:scale-98 cursor-pointer' : 'cursor-not-allowed'}
                  ${selectedAnswer === idx && !isAnswerLocked ? 'ring-4 ring-white' : ''}
                `}
              >
                {/* Geometric emblem */}
                <div className="absolute top-3 left-3 w-8 h-8 md:w-10 md:h-10 bg-white/20 rounded-full flex items-center justify-center">
                  <span className="text-white text-xl md:text-2xl font-bold">
                    {getGeometricIcon(idx)}
                  </span>
                </div>
                
                {/* Answer text */}
                <p className={`font-jakarta text-body-sm md:text-body-lg mt-10 md:mt-12 ${
                  isAnswerLocked && idx !== currentQuestion.answer_index && selectedAnswer !== idx
                    ? 'text-on-surface-variant'
                    : 'text-white'
                }`}>
                  {answer}
                </p>

                {/* Correct/Wrong indicator */}
                {isAnswerLocked && idx === currentQuestion.answer_index && (
                  <div className="absolute top-3 right-3">
                    <span className="material-symbols-outlined text-white text-[24px] md:text-[28px]">
                      check_circle
                    </span>
                  </div>
                )}
                {isAnswerLocked && selectedAnswer === idx && idx !== currentQuestion.answer_index && (
                  <div className="absolute top-3 right-3">
                    <span className="material-symbols-outlined text-white text-[24px] md:text-[28px]">
                      cancel
                    </span>
                  </div>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Exit button */}
        <div className="text-center">
          <button
            onClick={onExit}
            className="font-jakarta text-body-sm text-on-surface-variant hover:text-on-surface underline transition"
          >
            Thoát game
          </button>
        </div>
      </div>
    </div>
  );
}