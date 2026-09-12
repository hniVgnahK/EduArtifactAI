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

/**
 * Crossword Game Component
 * - Load crossword grid and clues from backend
 * - Handle cell input and navigation
 * - Validate answers
 * - Calculate score: 10 points per correct word
 */
export default function CrosswordGame({
  roomCode,
  participantId,
  onExit,
}: CrosswordGameProps) {
  const [crosswordData, setCrosswordData] = useState<CrosswordData | null>(null);
  const [userAnswers, setUserAnswers] = useState<Record<number, string>>({});
  const [score, setScore] = useState(0);
  const [finalWordsCorrect, setFinalWordsCorrect] = useState(0);
  const [timeLeft, setTimeLeft] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [isGameOver, setIsGameOver] = useState(false);
  const [leaderboard, setLeaderboard] = useState<Leaderboard | null>(null);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const timerRef = useRef<number | null>(null);
  const isGameOverRef = useRef(false);

  // Sync isGameOver with ref to avoid stale closure
  useEffect(() => {
    isGameOverRef.current = isGameOver;
  }, [isGameOver]);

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
      if (isGameOverRef.current) {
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
  }, [roomCode]);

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
  };

  const handleSubmitClick = () => {
    const confirmed = window.confirm(
      'Bạn có chắc chắn muốn nộp bài không? Sau khi nộp bài, bạn sẽ không thể chỉnh sửa đáp án.'
    );
    if (confirmed) {
      submitScore();
    }
  };

  const submitScore = async () => {
    if (hasSubmitted || !crosswordData) return;

    // Tính thời gian đã sử dụng
    const spentTime = crosswordData.time_limit_seconds - timeLeft;

    // Tính điểm - So sánh case-insensitive
    let wordsCorrectTotal = 0;
    crosswordData.clues.forEach(clue => {
      const userAnswer = (userAnswers[clue.id] || '').trim().toUpperCase();
      const correctAnswer = clue.answer.toUpperCase();
      if (userAnswer === correctAnswer) {
        wordsCorrectTotal += 1;
      }
    });

    const finalScore = wordsCorrectTotal * POINTS_PER_WORD;
    setScore(finalScore);
    setFinalWordsCorrect(wordsCorrectTotal);
    setHasSubmitted(true);

    try {
      await apiService.updateScore(participantId, {
        scoreIncrease: finalScore,
        newStreak: 0,
        timeSpent: spentTime,
      });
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
  const getCellStatus = (entries: { clueId: number; charIndex: number }[]): 'correct' | 'incorrect' | 'neutral' | 'empty' => {
    // Chỉ kiểm tra sau khi nộp bài
    if (!hasSubmitted || !crosswordData) return 'neutral';
    
    let hasWrong = false;
    let hasCorrect = false;
    let hasEmpty = false;

    entries.forEach(e => {
      const clue = crosswordData.clues.find(c => c.id === e.clueId);
      if (!clue) return;
      
      const userAnswer = (userAnswers[e.clueId] || '').trim().toUpperCase();
      const correctAnswer = clue.answer.toUpperCase();
      
      if (userAnswer.length === 0 || userAnswer.length < correctAnswer.length) {
        hasEmpty = true;
      } else if (userAnswer === correctAnswer) {
        hasCorrect = true;
      } else {
        hasWrong = true;
      }
    });

    // Ưu tiên đỏ (sai) > vàng (trống) > xanh (đúng)
    if (hasWrong) return 'incorrect';
    if (hasEmpty) return 'empty';
    if (hasCorrect) return 'correct';
    return 'neutral';
  };

  // Chi hien ky tu khi tu da duoc kiem tra; tu sai hien dung ky tu nguoi choi go (khong lo dap an).
  const getCellDisplayLetter = (
    cell: CrosswordCell,
    entries: { clueId: number; charIndex: number }[],
    status: 'correct' | 'incorrect' | 'neutral' | 'empty'
  ): string | { correct: string; wrong: string } => {
    // Trước khi nộp bài: không hiển thị gì
    if (!hasSubmitted) return '';

    // Sau khi nộp bài: hiển thị đáp án
    if (status === 'correct') {
      return cell.letter;
    } else if (status === 'incorrect') {
      // Hiển thị chữ sai và chữ đúng
      const entry = entries[0];
      const typed = userAnswers[entry.clueId] || '';
      const wrongLetter = typed[entry.charIndex] || '';
      return { correct: cell.letter, wrong: wrongLetter };
    } else if (status === 'empty') {
      return cell.letter;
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
                ? 'border-red-300 bg-red-50 text-green-700'
                : status === 'empty'
                  ? 'border-yellow-300 bg-yellow-50 text-gray-800'
                  : 'border-gray-400 bg-white text-gray-800';

          // Kiểm tra xem displayLetter có phải object { correct, wrong } không
          const isWrongCell = typeof displayLetter === 'object' && displayLetter !== null && 'wrong' in displayLetter;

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
              {isWrongCell ? (
                <div className="w-full h-full flex items-center justify-center relative">
                  {/* Chữ sai nhỏ gạch ngang ở góc trên */}
                  <span className="absolute top-1 right-1 text-[10px] text-red-400 line-through font-bold">
                    {(displayLetter as { correct: string; wrong: string }).wrong}
                  </span>
                  {/* Chữ đúng to ở giữa */}
                  <span className="text-lg font-bold text-green-700">
                    {(displayLetter as { correct: string; wrong: string }).correct}
                  </span>
                </div>
              ) : (
                <div className="w-full h-full flex items-center justify-center text-lg font-bold">
                  {typeof displayLetter === 'string' ? displayLetter : ''}
                </div>
              )}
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
    // Tạo danh sách tất cả các từ với trạng thái đúng/sai
    const wordsList = crosswordData?.clues.map(clue => {
      const userAnswer = (userAnswers[clue.id] || '').trim().toUpperCase();
      const correctAnswer = clue.answer.toUpperCase();
      const isCorrect = userAnswer === correctAnswer;
      return {
        number: clue.number,
        direction: clue.direction === 'ACROSS' ? 'Ngang' : 'Dọc',
        clue: clue.clue,
        userAnswer: userAnswer || '(Không trả lời)',
        correctAnswer: clue.answer,
        isCorrect,
      };
    }) || [];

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

            {/* Danh sách tất cả các từ */}
            <div className="mt-8 bg-slate-700/30 rounded-xl p-6 border border-slate-600">
              <h2 className="text-xl font-bold text-cyan-400 mb-4">Danh sách từ</h2>
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {wordsList.map((word, index) => (
                  <div
                    key={index}
                    className={`p-3 rounded-lg text-sm ${
                      word.isCorrect
                        ? 'bg-green-900/20 border border-green-700/30'
                        : 'bg-red-900/20 border border-red-700/30'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      <span className={`text-lg ${word.isCorrect ? 'text-green-400' : 'text-red-400'}`}>
                        {word.isCorrect ? '✓' : '✗'}
                      </span>
                      <div className="flex-1">
                        <p className={`font-semibold ${word.isCorrect ? 'text-green-400' : 'text-red-400'}`}>
                          {word.number} {word.direction}: {word.clue}
                        </p>
                        <p className="text-gray-300 mt-1">
                          Của bạn: <span className="font-mono">{word.userAnswer}</span>
                          {!word.isCorrect && (
                            <>
                              {' → '}
                              Đúng: <span className="font-mono text-green-400">{word.correctAnswer}</span>
                            </>
                          )}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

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
                questionNumber={0}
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
                {!hasSubmitted ? (
                  <button
                    onClick={handleSubmitClick}
                    className="py-2 px-6 bg-green-600 hover:bg-green-700 text-white font-medium rounded-lg transition"
                  >
                    Nộp bài
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      setIsGameOver(true);
                      fetchLeaderboard();
                    }}
                    className="py-3 px-8 bg-cyan-600 hover:bg-cyan-700 text-white font-medium rounded-lg transition"
                  >
                    Đến bảng xếp hạng
                  </button>
                )}
              </div>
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
                        className="w-full px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-white font-mono uppercase disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-cyan-500"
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
                        className="w-full px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-white font-mono uppercase disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-cyan-500"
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