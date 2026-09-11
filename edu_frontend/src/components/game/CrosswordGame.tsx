import { useState, useEffect, useCallback, useRef } from 'react';
import { apiService } from '../../services/api';
import { websocketService } from '../../services/websocket';
import Timer from './Timer';
import ScoreBoard from './ScoreBoard';
import LeaderboardComponent from './Leaderboard';
import type { Leaderboard } from '../../types';

interface CrosswordGameProps {
  roomCode: string;
  participantId: string;
  playerName: string;
  onExit: () => void;
}

interface CrosswordCell {
  row: number;
  col: number;
  letter: string;
  clue_id: number | null;
  is_start: boolean;
}

interface CrosswordClue {
  id: number;
  direction: string;
  number: number;
  clue: string;
  answer: string;
  start_row: number;
  start_col: number;
}

interface CrosswordData {
  title: string;
  size: number;
  grid: CrosswordCell[];
  clues: CrosswordClue[];
  time_limit_seconds: number;
}

const POINTS_PER_WORD = 10;
const POINTS_PER_10_SECONDS_LEFT = 1;

/**
 * Crossword Game Component
 * - Load crossword grid and clues from backend
 * - Handle cell input and navigation
 * - Validate answers
 * - Calculate score: 10 points/word + 1 point per 10 seconds remaining
 */
export default function CrosswordGame({
  roomCode,
  participantId,
  onExit,
}: CrosswordGameProps) {
  const [crosswordData, setCrosswordData] = useState<CrosswordData | null>(null);
  const [userAnswers, setUserAnswers] = useState<Record<number, string>>({});
  const [correctWords, setCorrectWords] = useState<Set<number>>(new Set());
  const [incorrectWords, setIncorrectWords] = useState<Set<number>>(new Set());
  const [scoreExcludedWords, setScoreExcludedWords] = useState<Set<number>>(new Set());
  const [score, setScore] = useState(0);
  const [finalWordsCorrect, setFinalWordsCorrect] = useState(0);
  const [timeLeft, setTimeLeft] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [isGameOver, setIsGameOver] = useState(false);
  const [leaderboard, setLeaderboard] = useState<Leaderboard | null>(null);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const timerRef = useRef<number | null>(null);

  // Load crossword data
  useEffect(() => {
    loadCrossword();

    const handleGameEnded = () => {
      console.log('[Crossword] Game ended event received');
      setIsGameOver(true);
      fetchLeaderboard();
    };

    const handleScoreUpdate = (data: any) => {
      console.log('[Crossword] Score update event received:', data);
      if (isGameOver) {
        fetchLeaderboard();
      }
    };

    websocketService.on('game_ended', handleGameEnded);
    websocketService.on('score_update', handleScoreUpdate);

    return () => {
      if (timerRef.current !== null) {
        clearInterval(timerRef.current);
      }
      websocketService.off('game_ended', handleGameEnded);
      websocketService.off('score_update', handleScoreUpdate);
    };
  }, [roomCode, isGameOver]);

  const loadCrossword = async () => {
    try {
      const response = await apiService.getRoomQuestions(roomCode);
      const contentJson = JSON.parse(response.data.contentJson);
      
      const data: CrosswordData = {
        title: contentJson.title || 'Crossword Puzzle',
        size: contentJson.size,
        grid: contentJson.grid,
        clues: contentJson.clues,
        time_limit_seconds: contentJson.time_limit_seconds || 300, // Default 5 minutes
      };

      setCrosswordData(data);
      setTimeLeft(data.time_limit_seconds);
      
      // Initialize user answers
      const initialAnswers: Record<number, string> = {};
      data.clues.forEach(clue => {
        initialAnswers[clue.id] = '';
      });
      setUserAnswers(initialAnswers);

      // Start timer
      startTimer(data.time_limit_seconds);
      setIsLoading(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải crossword');
      setIsLoading(false);
    }
  };

  const startTimer = (initialTime: number) => {
    let remaining = initialTime;
    timerRef.current = window.setInterval(() => {
      remaining -= 1;
      setTimeLeft(remaining);
      
      if (remaining <= 0) {
        handleTimeUp();
      }
    }, 1000);
  };

  const handleTimeUp = () => {
    if (timerRef.current !== null) {
      clearInterval(timerRef.current);
    }
    if (!hasSubmitted) {
      submitScore();
    }
  };

  const handleAnswerChange = (clueId: number, value: string) => {
    setUserAnswers(prev => ({
      ...prev,
      [clueId]: value.toUpperCase()
    }));

    // Trang thai tinh diem khong duoc reset de ngan viec sua dap an roi nhan lai diem da bi loai.
    setCorrectWords(prev => {
      if (!prev.has(clueId)) return prev;
      const next = new Set(prev);
      next.delete(clueId);
      return next;
    });
    setIncorrectWords(prev => {
      if (!prev.has(clueId)) return prev;
      const next = new Set(prev);
      next.delete(clueId);
      return next;
    });
  };

  const performCheck = () => {
    if (!crosswordData) return;

    const newCorrectWords = new Set<number>();
    const newIncorrectWords = new Set<number>();
    const newlyExcludedIds: number[] = [];

    crosswordData.clues.forEach(clue => {
      const userAnswer = (userAnswers[clue.id] || '').trim();
      if (userAnswer.length === 0) {
        return;
      }
      if (userAnswer === clue.answer) {
        newCorrectWords.add(clue.id);
        newlyExcludedIds.push(clue.id);
      } else if (userAnswer.length === clue.answer.length) {
        newIncorrectWords.add(clue.id);
      }
      // Con lai la dien dang do (chua du ky tu) -> giu trung tinh
    });

    setCorrectWords(newCorrectWords);
    setIncorrectWords(newIncorrectWords);
    setScoreExcludedWords(prev => {
      const next = new Set(prev);
      newlyExcludedIds.forEach(id => next.add(id));
      return next;
    });
  };

  /**
   * Nhac giao vien/hoc sinh truoc khi kiem tra: tu dang dung se khong duoc tinh diem khi nop bai.
   */
  const handleCheckClick = () => {
    const confirmed = window.confirm(
      'Sau khi kiểm tra, các từ đang điền đúng sẽ không được tính điểm khi nộp bài. Bạn có muốn tiếp tục kiểm tra không?'
    );
    if (confirmed) {
      performCheck();
    }
  };

  const submitScore = async () => {
    if (hasSubmitted || !crosswordData) return;

    // Tinh diem truc tiep tu dap an hien tai (khong dua vao correctWords vi state co the chua kip cap nhat).
    let wordsCorrectForScore = 0;
    let wordsCorrectTotal = 0;
    crosswordData.clues.forEach(clue => {
      const userAnswer = (userAnswers[clue.id] || '').trim();
      if (userAnswer === clue.answer) {
        wordsCorrectTotal += 1;
        if (!scoreExcludedWords.has(clue.id)) {
          wordsCorrectForScore += 1;
        }
      }
    });

    const timeBonus = Math.floor(timeLeft / 10);
    const finalScore = (wordsCorrectForScore * POINTS_PER_WORD) + (timeBonus * POINTS_PER_10_SECONDS_LEFT);
    setScore(finalScore);
    setFinalWordsCorrect(wordsCorrectTotal);
    setHasSubmitted(true);

    try {
      await apiService.updateScore(participantId, {
        scoreIncrease: finalScore,
        newStreak: wordsCorrectTotal,
      });
      setIsGameOver(true);
      fetchLeaderboard();
    } catch (err) {
      console.error('Error submitting score:', err);
      setError('Không thể gửi điểm');
    }

    if (timerRef.current !== null) {
      clearInterval(timerRef.current);
    }
  };

  const fetchLeaderboard = useCallback(async () => {
    try {
      const response = await apiService.getLeaderboard(roomCode);
      setLeaderboard(response.data);
    } catch (err) {
      console.error('Error fetching leaderboard:', err);
    }
  }, [roomCode]);

  /**
   * Xac dinh cac (clueId, viTriKyTu) di qua moi o luoi, dung de to mau va lay ky tu
   * nguoi choi da go tai o giao nhau ma khong can them field moi tu backend.
   */
  const buildCellClueEntries = (clues: CrosswordClue[]) => {
    const map: Record<string, { clueId: number; charIndex: number }[]> = {};
    clues.forEach(clue => {
      const length = clue.answer.length;
      for (let i = 0; i < length; i++) {
        const row = clue.direction === 'ACROSS' ? clue.start_row : clue.start_row + i;
        const col = clue.direction === 'ACROSS' ? clue.start_col + i : clue.start_col;
        const key = `${row}-${col}`;
        if (!map[key]) map[key] = [];
        map[key].push({ clueId: clue.id, charIndex: i });
      }
    });
    return map;
  };

  // Uu tien do (co tu sai) > xanh (co tu dung) > trung tinh, theo dung thoa thuan voi giao vien.
  const getCellStatus = (entries: { clueId: number; charIndex: number }[]): 'correct' | 'incorrect' | 'neutral' => {
    if (entries.some(e => incorrectWords.has(e.clueId))) return 'incorrect';
    if (entries.some(e => correctWords.has(e.clueId))) return 'correct';
    return 'neutral';
  };

  // Chi hien ky tu khi tu da duoc kiem tra; tu sai hien dung ky tu nguoi choi go (khong lo dap an).
  const getCellDisplayLetter = (
    cell: CrosswordCell,
    entries: { clueId: number; charIndex: number }[],
    status: 'correct' | 'incorrect' | 'neutral'
  ): string => {
    if (status === 'correct') return cell.letter;
    if (status === 'incorrect') {
      const entry = entries.find(e => incorrectWords.has(e.clueId));
      if (!entry) return '';
      const typed = userAnswers[entry.clueId] || '';
      return typed[entry.charIndex] || '';
    }
    return '';
  };

  // Render grid helper
  const renderGrid = () => {
    if (!crosswordData) return null;

    const { size, grid, clues } = crosswordData;
    const gridMap: Record<string, CrosswordCell> = {};
    grid.forEach(cell => {
      gridMap[`${cell.row}-${cell.col}`] = cell;
    });
    const cellClueEntries = buildCellClueEntries(clues);

    const rows = [];
    for (let r = 0; r < size; r++) {
      const cells = [];
      for (let c = 0; c < size; c++) {
        const key = `${r}-${c}`;
        const cell = gridMap[key];
        
        if (cell) {
          // Find clue number for this cell
          const clue = clues.find(cl => cl.start_row === r && cl.start_col === c);
          const clueNumber = clue?.number;
          const entries = cellClueEntries[key] || [];
          const status = getCellStatus(entries);
          const displayLetter = getCellDisplayLetter(cell, entries, status);

          const cellStyle =
            status === 'correct'
              ? 'border-green-500 bg-green-50 text-green-700'
              : status === 'incorrect'
                ? 'border-red-500 bg-red-50 text-red-700'
                : 'border-gray-400 bg-white text-gray-800';

          cells.push(
            <div
              key={key}
              className={`relative w-10 h-10 border transition-colors ${cellStyle}`}
            >
              {clueNumber && (
                <span className="absolute top-0 left-0 text-[8px] font-bold text-gray-600 pl-0.5">
                  {clueNumber}
                </span>
              )}
              <div className="w-full h-full flex items-center justify-center text-lg font-bold">
                {displayLetter}
              </div>
            </div>
          );
        } else {
          cells.push(
            <div
              key={key}
              className="w-10 h-10 bg-gray-900"
            />
          );
        }
      }
      rows.push(
        <div key={r} className="flex">
          {cells}
        </div>
      );
    }

    return <div className="inline-block">{rows}</div>;
  };

  // Loading state
  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-cyan-400 mx-auto mb-4"></div>
          <p className="text-gray-300">Đang tải crossword...</p>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center p-4">
        <div className="bg-slate-800 rounded-xl shadow-lg p-8 max-w-md w-full text-center border border-red-500/30">
          <h2 className="text-xl font-semibold text-red-400 mb-4">Lỗi</h2>
          <p className="text-gray-300 mb-6">{error}</p>
          <button
            onClick={onExit}
            className="py-2 px-6 bg-cyan-600 text-white font-medium rounded-lg hover:bg-cyan-700 transition"
          >
            Quay lại
          </button>
        </div>
      </div>
    );
  }

  // Game over - show leaderboard
  if (isGameOver && leaderboard) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-4">
        <div className="max-w-4xl mx-auto">
          <div className="bg-slate-800/80 backdrop-blur-sm rounded-2xl shadow-2xl p-8 border border-slate-700">
            <h1 className="text-3xl font-bold text-center mb-2 bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent">
              {crosswordData?.title || 'Crossword Game'}
            </h1>
            <p className="text-center text-gray-400 mb-6">Trò chơi đã kết thúc</p>
            
            <div className="mb-8 text-center">
              <p className="text-gray-300 mb-2">Điểm của bạn:</p>
              <p className="text-5xl font-bold text-cyan-400">{score}</p>
              <p className="text-sm text-gray-400 mt-2">
                {finalWordsCorrect}/{crosswordData?.clues.length} từ đúng
              </p>
            </div>

            <LeaderboardComponent
              leaderboard={leaderboard}
              currentParticipantName={participantId}
            />

            <button
              onClick={onExit}
              className="mt-8 w-full py-3 px-6 bg-slate-700 hover:bg-slate-600 text-white font-medium rounded-lg transition"
            >
              Thoát
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Main game UI
  if (!crosswordData) return null;

  const acrossClues = crosswordData.clues.filter(c => c.direction === 'ACROSS');
  const downClues = crosswordData.clues.filter(c => c.direction === 'DOWN');

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-4">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="bg-slate-800/80 backdrop-blur-sm rounded-2xl shadow-2xl p-6 mb-4 border border-slate-700">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-bold bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent">
              {crosswordData.title}
            </h1>
            <div className="flex items-center gap-6">
              <ScoreBoard 
                score={score} 
                streak={0} 
                questionNumber={correctWords.size}
                totalQuestions={crosswordData.clues.length}
              />
              <Timer 
                durationSeconds={crosswordData.time_limit_seconds} 
                onTimeUp={handleTimeUp} 
              />
            </div>
          </div>
        </div>

        {/* Main content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Grid section */}
          <div className="lg:col-span-2">
            <div className="bg-slate-800/80 backdrop-blur-sm rounded-2xl shadow-2xl p-6 border border-slate-700">
              <div className="flex justify-center mb-4">
                {renderGrid()}
              </div>
              
              <div className="flex gap-3 justify-center">
                <button
                  onClick={handleCheckClick}
                  disabled={hasSubmitted}
                  className="py-2 px-6 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 text-white font-medium rounded-lg transition"
                >
                  Kiểm tra
                </button>
                <button
                  onClick={submitScore}
                  disabled={hasSubmitted}
                  className="py-2 px-6 bg-green-600 hover:bg-green-700 disabled:bg-gray-600 text-white font-medium rounded-lg transition"
                >
                  Nộp bài
                </button>
              </div>

              <p className="mt-3 text-center text-xs text-amber-400">
                Lưu ý: từ đang điền đúng tại thời điểm bấm "Kiểm tra" sẽ không được tính điểm khi nộp bài.
              </p>

              {(correctWords.size > 0 || incorrectWords.size > 0) && (
                <div className="mt-4 text-center">
                  <p className="text-cyan-400 font-semibold">
                    {correctWords.size}/{crosswordData.clues.length} từ đúng
                    {incorrectWords.size > 0 && (
                      <span className="text-red-400"> · {incorrectWords.size} từ sai</span>
                    )}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Clues section */}
          <div className="lg:col-span-1">
            <div className="bg-slate-800/80 backdrop-blur-sm rounded-2xl shadow-2xl p-6 border border-slate-700">
              <h2 className="text-xl font-bold text-cyan-400 mb-4">Gợi ý</h2>
              
              {/* Across clues */}
              <div className="mb-6">
                <h3 className="text-lg font-semibold text-gray-300 mb-3">Ngang</h3>
                <div className="space-y-3">
                  {acrossClues.map(clue => (
                    <div key={clue.id} className="bg-slate-700/50 rounded-lg p-3">
                      <p className="text-sm font-bold text-cyan-400 mb-1">{clue.number}.</p>
                      <p className="text-sm text-gray-300 mb-2">{clue.clue}</p>
                      <input
                        type="text"
                        value={userAnswers[clue.id] || ''}
                        onChange={(e) => handleAnswerChange(clue.id, e.target.value)}
                        maxLength={clue.answer.length}
                        disabled={hasSubmitted}
                        placeholder={`(${clue.answer.length} chữ)`}
                        className={`w-full px-3 py-2 bg-slate-900 border rounded-lg text-white font-mono uppercase
                          ${correctWords.has(clue.id)
                            ? 'border-green-500 text-green-400'
                            : incorrectWords.has(clue.id)
                              ? 'border-red-500 text-red-400'
                              : 'border-slate-600'}
                          disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-cyan-500`}
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Down clues */}
              <div>
                <h3 className="text-lg font-semibold text-gray-300 mb-3">Dọc</h3>
                <div className="space-y-3">
                  {downClues.map(clue => (
                    <div key={clue.id} className="bg-slate-700/50 rounded-lg p-3">
                      <p className="text-sm font-bold text-cyan-400 mb-1">{clue.number}.</p>
                      <p className="text-sm text-gray-300 mb-2">{clue.clue}</p>
                      <input
                        type="text"
                        value={userAnswers[clue.id] || ''}
                        onChange={(e) => handleAnswerChange(clue.id, e.target.value)}
                        maxLength={clue.answer.length}
                        disabled={hasSubmitted}
                        placeholder={`(${clue.answer.length} chữ)`}
                        className={`w-full px-3 py-2 bg-slate-900 border rounded-lg text-white font-mono uppercase
                          ${correctWords.has(clue.id)
                            ? 'border-green-500 text-green-400'
                            : incorrectWords.has(clue.id)
                              ? 'border-red-500 text-red-400'
                              : 'border-slate-600'}
                          disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-cyan-500`}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}