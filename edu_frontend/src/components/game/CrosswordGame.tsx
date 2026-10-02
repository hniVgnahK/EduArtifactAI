import { useState, useEffect, useCallback, useRef } from 'react';
import { apiService } from '../../services/api';
import { websocketService } from '../../services/websocket';
import Timer from './Timer';
import CrosswordScoreBoard from './CrosswordScoreBoard';
import LeaderboardComponent from './Leaderboard';
import Badge from '../ui/Badge';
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
  const [cellSize, setCellSize] = useState(40);
  const timerRef = useRef<number | null>(null);
  const isGameOverRef = useRef(false);
  const hasSubmittedRef = useRef(false);

  // Sync isGameOver with ref to avoid stale closure
  useEffect(() => {
    isGameOverRef.current = isGameOver;
  }, [isGameOver]);

  // Sync hasSubmitted with ref to avoid stale closure in timer
  useEffect(() => {
    hasSubmittedRef.current = hasSubmitted;
  }, [hasSubmitted]);

  // Dynamic cell size based on viewport
  useEffect(() => {
    const handleResize = () => {
      const width = window.innerWidth;
      if (width >= 1024) setCellSize(40);
      else if (width >= 768) setCellSize(32);
      else setCellSize(24);
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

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
      // Kiểm tra xem đã submit chưa trước khi cập nhật
      if (isGameOverRef.current || hasSubmittedRef.current) {
        if (timerRef.current !== null) {
          clearInterval(timerRef.current);
          timerRef.current = null;
        }
        return;
      }
      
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

    // Dừng đồng hồ ngay khi bắt đầu submit
    if (timerRef.current !== null) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    // Tính thời gian đã sử dụng
    const spentTime = crosswordData.time_limit_seconds - timeLeft;

    // Tính điểm - So sánh case-insensitive và build answers[] cho Question Analysis
    let wordsCorrectTotal = 0;
    const answers: Array<{questionIndex: number, isCorrect: boolean}> = [];
    
    crosswordData.clues.forEach(clue => {
      const userAnswer = (userAnswers[clue.id] || '').trim().toUpperCase();
      const correctAnswer = clue.answer.toUpperCase();
      const isCorrect = userAnswer === correctAnswer;
      
      if (isCorrect) {
        wordsCorrectTotal += 1;
      }
      
      answers.push({
        questionIndex: clue.id,
        isCorrect
      });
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
        answers: answers.map(a => ({
          questionIndex: a.questionIndex,
          selectedAnswer: null, // Crossword không có concept "chọn option A/B/C/D"
          isCorrect: a.isCorrect
        }))
      });
    } catch (err) {
      console.error('Error submitting score:', err);
      setError('Không thể gửi điểm');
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

  // Hien thi ky tu nguoi dung go realtime (truoc khi nop bai) hoac ket qua sau khi nop bai
  const getCellDisplayLetter = (
    cell: CrosswordCell,
    entries: { clueId: number; charIndex: number }[],
    status: 'correct' | 'incorrect' | 'neutral' | 'empty'
  ): string | { correct: string; wrong: string } => {
    // Trước khi nộp bài: hiển thị chữ người dùng đang gõ
    if (!hasSubmitted) {
      // Kiểm tra TẤT CẢ các entry (ô giao nhau có thể có nhiều clue)
      // Hiển thị ký tự đầu tiên tìm thấy (không rỗng)
      for (const entry of entries) {
        const userAnswer = userAnswers[entry.clueId] || '';
        const char = userAnswer[entry.charIndex]?.toUpperCase();
        if (char) {
          return char;
        }
      }
      return '';
    }

    // Sau khi nộp bài: hiển thị đáp án với màu sắc phân biệt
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
              ? 'border-tertiary bg-tertiary-fixed text-tertiary'
              : status === 'incorrect'
                ? 'border-error bg-error-container text-tertiary'
                : status === 'empty'
                  ? 'border-outline-variant bg-surface-container-high text-on-surface-variant'
                  : 'border-outline-variant bg-surface-container-lowest text-on-surface';

          // Kiểm tra xem displayLetter có phải object { correct, wrong } không
          const isWrongCell = typeof displayLetter === 'object' && displayLetter !== null && 'wrong' in displayLetter;

          cells.push(
            <div
              key={key}
              className={`relative border transition-colors ${cellStyle}`}
              style={{ width: cellSize, height: cellSize }}
            >
              {clueNumber && (
                <span className="absolute top-0 left-0 text-[6px] md:text-[8px] font-bold text-on-surface-variant pl-0.5">
                  {clueNumber}
                </span>
              )}
              {isWrongCell ? (
                <div className="w-full h-full flex items-center justify-center relative">
                  {/* Chữ sai nhỏ gạch ngang ở góc trên */}
                  <span className="absolute top-1 right-1 text-[8px] md:text-[10px] text-error line-through font-bold">
                    {(displayLetter as { correct: string; wrong: string }).wrong}
                  </span>
                  {/* Chữ đúng to ở giữa */}
                  <span className="text-sm md:text-lg font-bold text-tertiary">
                    {(displayLetter as { correct: string; wrong: string }).correct}
                  </span>
                </div>
              ) : (
                <div className="w-full h-full flex items-center justify-center text-sm md:text-lg font-bold">
                  {typeof displayLetter === 'string' ? displayLetter : ''}
                </div>
              )}
            </div>
          );
        } else {
          cells.push(
            <div
              key={key}
              className="bg-surface-variant"
              style={{ width: cellSize, height: cellSize }}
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
      <div className="min-h-screen bg-surface font-jakarta flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 mx-auto mb-unit-md rounded-full border-4 border-primary/30 border-t-primary animate-spin"></div>
          <p className="text-body-md text-on-surface-variant">Đang tải crossword...</p>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="min-h-screen bg-surface font-jakarta flex items-center justify-center p-4">
        <div className="bg-surface-container-lowest rounded-3xl shadow-xl p-unit-2xl max-w-md w-full text-center border border-error-container">
          <div className="w-20 h-20 mx-auto mb-unit-md rounded-full bg-error-container flex items-center justify-center">
            <span className="material-symbols-outlined text-error text-[40px]">error</span>
          </div>
          <h2 className="font-rubik text-headline-md text-on-surface mb-unit-sm">Lỗi</h2>
          <p className="font-jakarta text-body-md text-on-surface-variant mb-unit-xl">{error}</p>
          <button
            onClick={onExit}
            className="py-unit-sm px-unit-xl bg-primary text-on-primary font-rubik font-bold rounded-2xl hover:bg-primary-container transition"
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
      <div className="min-h-screen bg-surface font-jakarta p-4">
        <div className="max-w-4xl mx-auto pt-unit-xl">
          <div className="text-center mb-unit-2xl">
            <div className="inline-block mb-unit-md">
              <div className="text-8xl animate-bounce">📝</div>
            </div>
            <h1 className="font-rubik text-headline-xl text-on-surface mb-unit-sm">
              Hoàn thành!
            </h1>
            <div className="flex items-center justify-center gap-unit-md flex-wrap">
              <Badge variant="primary" size="md">
                <span className="material-symbols-outlined text-[18px]">star</span>
                <span className="font-rubik text-headline-sm">{score} điểm</span>
              </Badge>
              <Badge variant="tertiary" size="md">
                <span className="material-symbols-outlined text-[18px]">check_circle</span>
                <span className="font-rubik text-headline-sm">{finalWordsCorrect}/{crosswordData?.clues.length} từ đúng</span>
              </Badge>
            </div>
          </div>

          <LeaderboardComponent
            leaderboard={leaderboard}
            currentParticipantName={participantId}
          />

          {/* Danh sách tất cả các từ */}
          <div className="mt-unit-xl bg-surface-container-high/30 rounded-2xl p-unit-lg border border-surface-container-high">
            <h2 className="font-rubik text-headline-sm text-primary mb-unit-md">Danh sách từ</h2>
            <div className="space-y-unit-sm max-h-96 overflow-y-auto">
              {wordsList.map((word, index) => (
                <div
                  key={index}
                  className={`p-unit-md rounded-xl text-sm ${
                    word.isCorrect
                      ? 'bg-tertiary-fixed/30 border border-tertiary'
                      : 'bg-error-container/30 border border-error'
                  }`}
                >
                  <div className="flex items-start gap-unit-sm">
                    <span className={`text-lg ${word.isCorrect ? 'text-tertiary' : 'text-error'}`}>
                      {word.isCorrect ? '✓' : '✗'}
                    </span>
                    <div className="flex-1">
                      <p className={`font-rubik font-semibold ${word.isCorrect ? 'text-tertiary' : 'text-error'}`}>
                        {word.number} {word.direction}: {word.clue}
                      </p>
                      <p className="font-jakarta text-on-surface mt-1">
                        Của bạn: <span className="font-mono">{word.userAnswer}</span>
                        {!word.isCorrect && (
                          <>
                            {' → '}
                            Đúng: <span className="font-mono text-tertiary">{word.correctAnswer}</span>
                          </>
                        )}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="text-center mt-unit-xl">
            <button
              onClick={onExit}
              className="py-unit-md px-unit-2xl font-rubik text-label-lg font-bold rounded-2xl shadow-3d-md hover:-translate-y-0.5 active:translate-y-1 active:shadow-none transition-all ease-bouncy"
              style={{
                backgroundColor: '#630ed4',
                color: '#ffffff',
                boxShadow: '0 6px 0 0 #430796'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#7c3aed';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = '#630ed4';
              }}
            >
              Thoát game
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
    <div className="min-h-screen bg-surface font-jakarta p-4">
      {/* Ambient background */}
      <div className="fixed -top-24 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-3xl pointer-events-none -z-10"></div>
      <div className="fixed bottom-0 right-1/4 w-80 h-80 bg-tertiary/10 rounded-full blur-3xl pointer-events-none -z-10"></div>

      <div className="max-w-7xl mx-auto pt-unit-md pb-unit-xl">
        {/* Header */}
        <div className="bg-surface-container-lowest backdrop-blur-sm rounded-3xl shadow-xl p-unit-lg mb-unit-md border border-surface-container-high">
          <div className="flex items-center justify-between">
            <h1 className="font-rubik text-headline-md text-on-surface">
              {crosswordData.title}
            </h1>
            <div className="flex items-center gap-6">
              <CrosswordScoreBoard score={score} />
              <Timer 
                durationSeconds={crosswordData.time_limit_seconds} 
                timeLeft={timeLeft}
              />
            </div>
          </div>
        </div>

        {/* Main content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-unit-md">
          {/* Grid section */}
          <div className="lg:col-span-2">
            <div className="bg-surface-container-lowest backdrop-blur-sm rounded-3xl shadow-xl p-unit-lg border border-surface-container-high">
              <div className="flex justify-center mb-unit-md overflow-x-auto">
                {renderGrid()}
              </div>
              
              <div className="flex gap-unit-sm justify-center">
                {!hasSubmitted ? (
                  <button
                    onClick={handleSubmitClick}
                    className="py-unit-md px-unit-2xl font-rubik text-label-lg font-bold rounded-2xl shadow-3d-md hover:-translate-y-0.5 active:translate-y-1 active:shadow-none transition-all ease-bouncy"
                    style={{
                      backgroundColor: '#007650',
                      color: '#ffffff',
                      boxShadow: '0 6px 0 0 #005236'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor = '#005b3d';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor = '#007650';
                    }}
                  >
                    Nộp bài
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      setIsGameOver(true);
                      fetchLeaderboard();
                    }}
                    className="py-unit-md px-unit-2xl font-rubik text-label-lg font-bold rounded-2xl shadow-3d-md hover:-translate-y-0.5 active:translate-y-1 active:shadow-none transition-all ease-bouncy"
                    style={{
                      backgroundColor: '#630ed4',
                      color: '#ffffff',
                      boxShadow: '0 6px 0 0 #430796'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor = '#7c3aed';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor = '#630ed4';
                    }}
                  >
                    Đến bảng xếp hạng
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Clues section */}
          <div className="lg:col-span-1">
            <div className="bg-surface-container-lowest backdrop-blur-sm rounded-3xl shadow-xl p-unit-lg border border-surface-container-high">
              <h2 className="font-rubik text-headline-sm text-primary mb-unit-md">Gợi ý</h2>
              
              {/* Across clues */}
              <div className="mb-unit-lg">
                <h3 className="font-rubik text-label-lg text-on-surface mb-unit-sm">Ngang</h3>
                <div className="space-y-unit-sm">
                  {acrossClues.map(clue => (
                    <div key={clue.id} className="bg-surface-container-low rounded-xl p-unit-sm">
                      <p className="font-rubik text-body-sm font-bold text-primary mb-1">{clue.number}.</p>
                      <p className="font-jakarta text-body-sm text-on-surface mb-unit-xs">{clue.clue}</p>
                      <input
                        type="text"
                        value={userAnswers[clue.id] || ''}
                        onChange={(e) => handleAnswerChange(clue.id, e.target.value)}
                        maxLength={clue.answer.length}
                        disabled={hasSubmitted}
                        placeholder={`(${clue.answer.length} chữ)`}
                        className="w-full px-unit-sm py-unit-xs bg-surface-container-lowest border-2 border-outline rounded-xl font-mono uppercase disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-primary"
                        style={{ color: '#181445' }}
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Down clues */}
              <div>
                <h3 className="font-rubik text-label-lg text-on-surface mb-unit-sm">Dọc</h3>
                <div className="space-y-unit-sm">
                  {downClues.map(clue => (
                    <div key={clue.id} className="bg-surface-container-low rounded-xl p-unit-sm">
                      <p className="font-rubik text-body-sm font-bold text-primary mb-1">{clue.number}.</p>
                      <p className="font-jakarta text-body-sm text-on-surface mb-unit-xs">{clue.clue}</p>
                      <input
                        type="text"
                        value={userAnswers[clue.id] || ''}
                        onChange={(e) => handleAnswerChange(clue.id, e.target.value)}
                        maxLength={clue.answer.length}
                        disabled={hasSubmitted}
                        placeholder={`(${clue.answer.length} chữ)`}
                        className="w-full px-unit-sm py-unit-xs bg-surface-container-lowest border-2 border-outline rounded-xl font-mono uppercase disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-primary"
                        style={{ color: '#181445' }}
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