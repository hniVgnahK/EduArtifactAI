import { useState, useEffect, useCallback, useMemo } from 'react';
import { apiService } from '../../services/api';
import { websocketService } from '../../services/websocket';
import Badge from '../ui/Badge';
import type { MatchingPair, Leaderboard } from '../../types';
import LeaderboardComponent from './Leaderboard';

interface MatchingGameProps {
  roomCode: string;
  participantId: string;
  playerName: string;
  onExit: () => void;
}

const POINTS_CORRECT = 10;
const TIME_BONUS_MAX = 5;
interface MatchedPair {
  id: number;
  term: string;
  definition: string;
}

/**
 * Matching Game Component:
 * - Load pairs tu backend
 * - Display terms and definitions separately (shuffled)
 * - User clicks term -> clicks definition to match
 * - Track score, attempts, time
 * - Hien thi leaderboard khi ket thuc
 */
export default function MatchingGame({
  roomCode,
  participantId,
  playerName,
  onExit,
}: MatchingGameProps) {
  const [allPairs, setAllPairs] = useState<MatchingPair[]>([]);
  const [matchedPairs, setMatchedPairs] = useState<MatchedPair[]>([]);
  const [answeredPairs, setAnsweredPairs] = useState<Array<{questionIndex: number, isCorrect: boolean}>>([]);
  const [gameTitle, setGameTitle] = useState('');
  const [timeLimit, setTimeLimit] = useState(60);
  const [timeLeft, setTimeLeft] = useState(60);
  const [score, setScore] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [selectedTermId, setSelectedTermId] = useState<number | null>(null);
  const [selectedDefId, setSelectedDefId] = useState<number | null>(null);
  const [lastMatchCorrect, setLastMatchCorrect] = useState<boolean | null>(null);
  const [errorPairId, setErrorPairId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [isGameOver, setIsGameOver] = useState(false);
  const [leaderboard, setLeaderboard] = useState<Leaderboard | null>(null);
  const [isLoadingLeaderboard, setIsLoadingLeaderboard] = useState(false);

  // Shuffle array utility
  const shuffleArray = <T,>(array: T[]): T[] => {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  };

  // Load pairs from backend
  useEffect(() => {
    loadPairs();
    
    // Setup WebSocket listeners for real-time events
    const handleGameEnded = () => {
      console.log('[MatchingGame] Game ended event received');
      setIsGameOver(true);
      fetchLeaderboard();
    };

    const handleScoreUpdate = (data: any) => {
      console.log('[MatchingGame] Score update event received:', data);
      // Optionally refresh leaderboard if game is over
      if (isGameOver) {
        fetchLeaderboard();
      }
    };

    websocketService.on('game_ended', handleGameEnded);
    websocketService.on('score_update', handleScoreUpdate);

    return () => {
      websocketService.off('game_ended', handleGameEnded);
      websocketService.off('score_update', handleScoreUpdate);
    };
  }, [roomCode, isGameOver]);

  // Timer countdown
  useEffect(() => {
    if (isLoading || isGameOver) return;

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          handleGameEnd();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isLoading, isGameOver]);

  const loadPairs = async () => {
    try {
      const response = await apiService.getRoomQuestions(roomCode);
      const data = response.data;
      const parsed = JSON.parse(data.contentJson);

      // Handle both formats
      const pairs: MatchingPair[] = Array.isArray(parsed)
        ? parsed
        : (parsed.pairs || []);

      setAllPairs(pairs);
      setGameTitle(data.artifactTitle || 'Matching Game');
      setTimeLimit(parsed.time_limit_seconds || 60);
      setTimeLeft(parsed.time_limit_seconds || 60);
      setIsLoading(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Khong the tai du lieu');
      setIsLoading(false);
    }
  };

  const handleTermClick = (id: number) => {
    if (isGameOver) return;
    setSelectedTermId((prev) => (prev === id ? null : id));
    setLastMatchCorrect(null);
    setErrorPairId(null);
  };

  const handleDefClick = (id: number) => {
    if (isGameOver || selectedTermId === null) return;

    setSelectedDefId(id);
    checkMatch(selectedTermId, id);
  };

  const checkMatch = (termId: number, defId: number) => {
    const pair = allPairs.find((p) => p.id === termId);
    if (!pair) return;

    setAttempts((prev) => prev + 1);

    if (pair.id === defId) {
      // Correct match!
      setLastMatchCorrect(true);
      const newMatched: MatchedPair = {
        id: pair.id,
        term: pair.term,
        definition: pair.definition,
      };
      setMatchedPairs((prev) => [...prev, newMatched]);
      setScore((prev) => prev + POINTS_CORRECT);
      
      // Lưu câu trả lời đúng cho Question Analysis
      setAnsweredPairs((prev) => [...prev, { questionIndex: pair.id, isCorrect: true }]);

      // Clear selections after short delay
      setTimeout(() => {
        setSelectedTermId(null);
        setSelectedDefId(null);
        setLastMatchCorrect(null);

        // Check if all pairs matched
        if (matchedPairs.length + 1 >= allPairs.length) {
          handleGameEnd();
        }
      }, 500);
    } else {
      // Wrong match
      setLastMatchCorrect(false);
      setErrorPairId(pair.id);
      
      // Lưu câu trả lời sai cho Question Analysis
      setAnsweredPairs((prev) => [...prev, { questionIndex: pair.id, isCorrect: false }]);
      
      setTimeout(() => {
        setSelectedTermId(null);
        setSelectedDefId(null);
        setLastMatchCorrect(null);
        setErrorPairId(null);
      }, 1000);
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

  const handleGameEnd = useCallback(async () => {
    if (isGameOver) return;
    setIsGameOver(true);

    // Calculate time bonus
    const timeBonus = Math.floor((timeLeft / timeLimit) * TIME_BONUS_MAX);
    const finalScore = score + timeBonus;

    try {
      await apiService.updateScore(participantId, {
        scoreIncrease: finalScore,
        newStreak: matchedPairs.length,
        answers: answeredPairs.map(ap => ({
          questionIndex: ap.questionIndex,
          selectedAnswer: null, // Matching không có concept "chọn option A/B/C/D"
          isCorrect: ap.isCorrect
        }))
      });
    } catch (err) {
      console.error('Khong the cap nhat diem:', err);
    }

    fetchLeaderboard();
  }, [isGameOver, score, timeLeft, timeLimit, matchedPairs.length, participantId, answeredPairs, fetchLeaderboard]);

  // Get unmatched pairs (memoized to prevent creating new array reference every render)
  const unmatchedPairs = useMemo(
    () => allPairs.filter((p) => !matchedPairs.some((m) => m.id === p.id)),
    [allPairs, matchedPairs]
  );

  // Shuffle terms and definitions for display (memoized to prevent re-shuffle on every render)
  const shuffledTerms = useMemo(() => shuffleArray(unmatchedPairs), [unmatchedPairs]);
  const shuffledDefinitions = useMemo(() => shuffleArray(unmatchedPairs), [unmatchedPairs]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // Loading state
  if (isLoading) {
    return (
      <div className="min-h-screen bg-surface font-jakarta flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 mx-auto mb-unit-md rounded-full border-4 border-secondary-container/30 border-t-secondary-container animate-spin"></div>
          <p className="text-body-md text-on-surface-variant">Đang tải trò chơi...</p>
        </div>
      </div>
    );
  }

  // Error state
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
            className="py-unit-sm px-unit-xl bg-secondary-container text-on-secondary font-rubik font-bold rounded-2xl hover:bg-secondary transition"
          >
            Thoát game
          </button>
        </div>
      </div>
    );
  }

  // Game Over - Show leaderboard
  if (isGameOver) {
    const finalScore = score + Math.floor((timeLeft / timeLimit) * TIME_BONUS_MAX);
    const streak = matchedPairs.length;

    return (
      <div className="min-h-screen bg-surface font-jakarta p-4">
        <div className="max-w-2xl mx-auto pt-unit-xl">
          <div className="text-center mb-unit-2xl">
            <div className="inline-block mb-unit-md">
              <div className="text-8xl animate-bounce">🎯</div>
            </div>
            <h1 className="font-rubik text-headline-xl text-on-surface mb-unit-sm">
              Hoàn thành!
            </h1>
            <div className="flex items-center justify-center gap-unit-md flex-wrap">
              <Badge variant="primary" size="md">
                <span className="material-symbols-outlined text-[18px]">star</span>
                <span className="font-rubik text-headline-sm">{finalScore} điểm</span>
              </Badge>
              <Badge variant="tertiary" size="md">
                <span className="material-symbols-outlined text-[18px]">link</span>
                <span className="font-rubik text-headline-sm">{matchedPairs.length}/{allPairs.length}</span>
              </Badge>
              {streak > 2 && (
                <Badge variant="secondary" size="md">
                  <span>🔥</span>
                  <span className="font-rubik text-headline-sm">{streak} streak</span>
                </Badge>
              )}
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
              className="py-unit-md px-unit-2xl bg-secondary-container text-on-secondary font-rubik text-label-lg font-bold rounded-2xl hover:bg-secondary shadow-3d-md shadow-[#8c0053] hover:-translate-y-0.5 active:translate-y-1 active:shadow-none transition-all ease-bouncy"
            >
              Thoát game
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface font-jakarta p-4">
      {/* Ambient background */}
      <div className="fixed -top-24 right-1/4 w-96 h-96 bg-secondary-container/10 rounded-full blur-3xl pointer-events-none -z-10"></div>
      <div className="fixed bottom-0 left-1/4 w-80 h-80 bg-primary/10 rounded-full blur-3xl pointer-events-none -z-10"></div>

      <div className="max-w-5xl mx-auto pt-unit-md pb-unit-xl">
        {/* Header */}
        <div className="text-center mb-unit-lg">
          <h1 className="font-rubik text-headline-md text-on-surface mb-unit-xs">
            {gameTitle}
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
            <Badge variant={timeLeft <= 10 ? 'secondary' : 'neutral'} size="sm">
              <span className="material-symbols-outlined text-[14px]">schedule</span>
              {formatTime(timeLeft)}
            </Badge>
          </div>
        </div>

        {/* Progress card */}
        <div className="bg-surface-container-lowest rounded-2xl p-unit-lg mb-unit-lg shadow-md border border-surface-container-high">
          <div className="flex items-center justify-between mb-unit-sm">
            <span className="font-jakarta text-body-sm text-on-surface-variant">
              Tiến độ: {matchedPairs.length}/{allPairs.length}
            </span>
            <span className="font-jakarta text-body-sm text-on-surface-variant">
              Lượt thử: {attempts}
            </span>
          </div>
          <div className="w-full bg-surface-container rounded-full h-3">
            <div
              className="bg-gradient-to-r from-secondary-container to-secondary h-3 rounded-full transition-all duration-500"
              style={{ width: `${(matchedPairs.length / allPairs.length) * 100}%` }}
            />
          </div>
        </div>

        {/* Match Status */}
        {selectedTermId !== null && lastMatchCorrect === null && (
          <div className="mb-unit-md p-unit-md rounded-xl text-center bg-primary-fixed border-2 border-primary">
            <p className="font-jakarta text-body-md text-on-primary-container">
              👉 Chọn một định nghĩa để ghép
            </p>
          </div>
        )}
        
        {lastMatchCorrect === true && (
          <div className="mb-unit-md p-unit-md rounded-xl text-center bg-tertiary-fixed border-2 border-tertiary animate-bounce">
            <p className="font-jakarta text-body-md text-tertiary font-bold">
              ✓ Đúng rồi! +{POINTS_CORRECT} điểm
            </p>
          </div>
        )}
        
        {lastMatchCorrect === false && (
          <div className="mb-unit-md p-unit-md rounded-xl text-center bg-error-container border-2 border-error animate-shake">
            <p className="font-jakarta text-body-md text-error font-bold">
              ✗ Sai rồi! Thử lại nhé
            </p>
          </div>
        )}

        {/* Game Board */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-unit-lg mb-unit-lg">
          {/* Terms Column */}
          <div className="bg-surface-container-lowest rounded-2xl p-unit-lg shadow-md border border-surface-container-high">
            <h2 className="font-rubik text-headline-sm text-on-surface mb-unit-md flex items-center gap-unit-xs">
              <span className="material-symbols-outlined text-[24px] text-secondary-container">label</span>
              Thuật ngữ
            </h2>
            <div className="space-y-unit-sm">
              {shuffledTerms.map((pair) => {
                const isMatched = matchedPairs.some((m) => m.id === pair.id);
                const isSelected = selectedTermId === pair.id;
                const hasError = errorPairId === pair.id;

                if (isMatched) return null;

                return (
                  <button
                    key={pair.id}
                    onClick={() => handleTermClick(pair.id)}
                    disabled={isGameOver}
                    className={`
                      w-full min-h-[44px] py-unit-md px-unit-md rounded-xl text-left transition-all font-jakarta text-body-sm md:text-body-md
                      ${isSelected
                        ? 'bg-secondary-container text-on-secondary scale-105 shadow-3d-md shadow-[#8c0053]'
                        : hasError
                          ? 'bg-error-container text-error animate-shake'
                          : 'bg-surface-container-low hover:bg-surface-container text-on-surface border border-outline-variant hover:scale-102'
                      }
                    `}
                  >
                    <span className="font-semibold">{pair.term}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Definitions Column */}
          <div className="bg-surface-container-lowest rounded-2xl p-unit-lg shadow-md border border-surface-container-high">
            <h2 className="font-rubik text-headline-sm text-on-surface mb-unit-md flex items-center gap-unit-xs">
              <span className="material-symbols-outlined text-[24px] text-primary">description</span>
              Định nghĩa
            </h2>
            <div className="space-y-unit-sm">
              {shuffledDefinitions.map((pair) => {
                const isMatched = matchedPairs.some((m) => m.id === pair.id);
                const isSelected = selectedDefId === pair.id;
                const isHighlighted = selectedTermId !== null && !isMatched;

                if (isMatched) return null;

                return (
                  <button
                    key={pair.id}
                    onClick={() => handleDefClick(pair.id)}
                    disabled={isGameOver || selectedTermId === null}
                    className={`
                      w-full min-h-[44px] py-unit-md px-unit-md rounded-xl text-left transition-all font-jakarta text-body-sm md:text-body-md
                      ${isSelected
                        ? 'bg-primary text-on-primary scale-105 shadow-3d-md shadow-primary-dark'
                        : isHighlighted
                          ? 'bg-primary-fixed text-on-primary-container border-2 border-primary hover:bg-primary-fixed-dim hover:scale-102 cursor-pointer'
                          : 'bg-surface-container text-on-surface-variant border border-outline-variant opacity-50 cursor-not-allowed'
                      }
                    `}
                  >
                    {pair.definition}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Matched Pairs */}
        {matchedPairs.length > 0 && (
          <div className="bg-tertiary-fixed/30 rounded-2xl p-unit-lg shadow-md border border-tertiary-fixed">
            <h3 className="font-rubik text-label-lg text-tertiary mb-unit-sm flex items-center gap-unit-xs">
              <span className="material-symbols-outlined text-[20px]">check_circle</span>
              Đã ghép ({matchedPairs.length}/{allPairs.length})
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-unit-xs">
              {matchedPairs.map((pair) => (
                <div
                  key={pair.id}
                  className="flex items-center gap-unit-xs bg-tertiary-fixed rounded-lg p-unit-xs border border-tertiary"
                >
                  <div className="w-6 h-6 rounded-full bg-tertiary text-on-tertiary text-xs flex items-center justify-center flex-shrink-0">
                    <span className="material-symbols-outlined text-[14px]">check</span>
                  </div>
                  <span className="font-jakarta text-body-sm text-tertiary font-medium truncate">
                    {pair.term}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Exit Button */}
        <div className="text-center mt-unit-lg">
          <button
            onClick={onExit}
            className="font-jakarta text-body-sm text-on-surface-variant hover:text-on-surface underline transition"
          >
            Thoát game
          </button>
        </div>
      </div>

      {/* Custom animation for shake effect */}
      <style>{`
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-8px); }
          75% { transform: translateX(8px); }
        }
        .animate-shake {
          animation: shake 0.4s ease-in-out;
        }
      `}</style>
    </div>
  );
}
