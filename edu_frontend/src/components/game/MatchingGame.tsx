import { useState, useEffect, useCallback, useMemo } from 'react';
import { apiService } from '../../services/api';
import { websocketService } from '../../services/websocket';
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
      setTimeout(() => {
        setSelectedTermId(null);
        setSelectedDefId(null);
        setLastMatchCorrect(null);
        setErrorPairId(null);
      }, 1000);
    }
  };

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
      });
    } catch (err) {
      console.error('Khong the cap nhat diem:', err);
    }

    fetchLeaderboard();
  }, [isGameOver, score, timeLeft, timeLimit, matchedPairs.length, participantId]);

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
      <div className="min-h-screen bg-gradient-to-br from-secondary-50 to-primary-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-secondary-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Dang tai tro choi...</p>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-secondary-50 to-primary-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-xl shadow-lg p-8 max-w-md w-full text-center">
          <h2 className="text-xl font-semibold text-red-600 mb-4">Loi</h2>
          <p className="text-gray-600 mb-6">{error}</p>
          <button
            onClick={onExit}
            className="py-2 px-6 bg-secondary-600 text-white font-medium rounded-lg hover:bg-secondary-700 transition"
          >
            Thoat
          </button>
        </div>
      </div>
    );
  }

  // Game Over - Show leaderboard
  if (isGameOver) {
    const finalScore = score + Math.floor((timeLeft / timeLimit) * TIME_BONUS_MAX);

    return (
      <div className="min-h-screen bg-gradient-to-br from-secondary-50 to-primary-50 p-4">
        <div className="max-w-2xl mx-auto pt-8">
          <div className="text-center mb-8">
            <h1 className="text-4xl font-bold text-gray-900 mb-2">Game Over!</h1>
            <div className="flex justify-center gap-8 text-lg">
              <div>
                <span className="text-gray-600">Score: </span>
                <span className="font-bold text-secondary-600">{finalScore}</span>
              </div>
              <div>
                <span className="text-gray-600">Matches: </span>
                <span className="font-bold text-primary-600">
                  {matchedPairs.length}/{allPairs.length}
                </span>
              </div>
            </div>
          </div>

          {isLoadingLeaderboard ? (
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-secondary-600 mx-auto"></div>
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
              className="py-3 px-8 bg-secondary-600 text-white font-medium rounded-lg hover:bg-secondary-700 transition"
            >
              Thoat game
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-secondary-50 to-primary-50 p-4">
      <div className="max-w-4xl mx-auto pt-4">
        {/* Header */}
        <div className="text-center mb-6">
          <h1 className="text-2xl font-bold text-gray-900">{gameTitle}</h1>
          <p className="text-sm text-gray-500">
            Playing as <span className="font-semibold">{playerName}</span>
          </p>
        </div>

        {/* Stats Bar */}
        <div className="bg-white rounded-xl shadow-lg p-4 mb-6">
          <div className="grid grid-cols-4 gap-4 text-center">
            <div>
              <p className="text-sm text-gray-500">Time Left</p>
              <p
                className={`text-2xl font-bold tabular-nums ${
                  timeLeft <= 10 ? 'text-red-500 animate-pulse' : 'text-secondary-600'
                }`}
              >
                {formatTime(timeLeft)}
              </p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Score</p>
              <p className="text-2xl font-bold text-primary-600">{score}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Matches</p>
              <p className="text-2xl font-bold text-gray-900">
                {matchedPairs.length}/{allPairs.length}
              </p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Attempts</p>
              <p className="text-2xl font-bold text-gray-600">{attempts}</p>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="mt-4">
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className="bg-secondary-500 h-2 rounded-full transition-all duration-500"
                style={{ width: `${(matchedPairs.length / allPairs.length) * 100}%` }}
              />
            </div>
          </div>
        </div>

        {/* Match Status */}
        {selectedTermId !== null && (
          <div
            className={`mb-4 p-3 rounded-lg text-center transition-all ${
              lastMatchCorrect === true
                ? 'bg-green-100 text-green-700'
                : lastMatchCorrect === false
                  ? 'bg-red-100 text-red-700'
                  : 'bg-blue-100 text-blue-700'
            }`}
          >
            {lastMatchCorrect === true && 'Dung roi! +10 diem'}
            {lastMatchCorrect === false && 'Sai roi! Thu lai'}
            {lastMatchCorrect === null && 'Chon mot dinh nghia de ghep'}
          </div>
        )}

        {/* Game Board */}
        <div className="grid md:grid-cols-2 gap-6">
          {/* Terms Column */}
          <div className="bg-white rounded-xl shadow-lg p-4">
            <h2 className="text-lg font-semibold text-gray-900 mb-4 text-center">Thuật ngữ</h2>
            <div className="space-y-2">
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
                    className={`w-full p-3 rounded-lg text-left transition-all ${
                      isSelected
                        ? 'bg-secondary-500 text-white shadow-md scale-105'
                        : hasError
                          ? 'bg-red-100 text-red-700 animate-shake'
                          : 'bg-gray-50 hover:bg-secondary-50 text-gray-900 border border-gray-200 hover:border-secondary-300'
                    }`}
                  >
                    <span className="font-semibold">{pair.term}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Definitions Column */}
          <div className="bg-white rounded-xl shadow-lg p-4">
            <h2 className="text-lg font-semibold text-gray-900 mb-4 text-center">Định nghĩa</h2>
            <div className="space-y-2">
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
                    className={`w-full p-3 rounded-lg text-left transition-all ${
                      isSelected
                        ? 'bg-primary-500 text-white shadow-md scale-105'
                        : isHighlighted
                          ? 'bg-primary-50 hover:bg-primary-100 text-gray-900 border border-primary-200 hover:border-primary-400 cursor-pointer'
                          : 'bg-gray-50 text-gray-700 border border-gray-200 opacity-60 cursor-not-allowed'
                    }`}
                  >
                    <span className="text-sm">{pair.definition}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Matched Pairs */}
        {matchedPairs.length > 0 && (
          <div className="mt-6 bg-green-50 rounded-xl shadow-lg p-4">
            <h3 className="text-sm font-semibold text-green-700 mb-3">
              Da ghep ({matchedPairs.length}/{allPairs.length})
            </h3>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-2">
              {matchedPairs.map((pair) => (
                <div
                  key={pair.id}
                  className="flex items-center gap-2 bg-white rounded-lg p-2 border border-green-200"
                >
                  <div className="w-6 h-6 rounded-full bg-green-500 text-white text-xs flex items-center justify-center font-bold">
                    ✓
                  </div>
                  <span className="text-sm font-medium text-gray-900 truncate">{pair.term}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Exit Button */}
        <div className="text-center mt-6">
          <button
            onClick={onExit}
            className="text-sm text-gray-500 hover:text-gray-700 underline"
          >
            Thoat game
          </button>
        </div>
      </div>

      {/* Custom animation for shake effect */}
      <style>{`
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-5px); }
          75% { transform: translateX(5px); }
        }
        .animate-shake {
          animation: shake 0.3s ease-in-out;
        }
      `}</style>
    </div>
  );
}
