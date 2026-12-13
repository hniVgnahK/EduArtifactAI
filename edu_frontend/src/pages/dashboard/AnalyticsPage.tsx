import { websocketService } from '../../services/websocket';
import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardTopBar from '../../components/layout/DashboardTopBar';
import { apiService } from '../../services/api';
import type { DashboardStats, GameSessionHistory, QuestionAnalysis, SessionHistoryFilter } from '../../types';
import {
  LineChart, Line, PieChart, Pie, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer, Cell
} from 'recharts';

const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6'];

export default function AnalyticsPage() {
  const navigate = useNavigate();
  
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [sessionHistory, setSessionHistory] = useState<GameSessionHistory[]>([]);
  const [sessionTrend, setSessionTrend] = useState<GameSessionHistory[]>([]);
  const [selectedRoomCode, setSelectedRoomCode] = useState<string>('');
  const [selectedSession, setSelectedSession] = useState<GameSessionHistory | null>(null);
  const [questionAnalysis, setQuestionAnalysis] = useState<QuestionAnalysis[]>([]);
  
  // Pagination & Filter state
  const [currentPage, setCurrentPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [filterGameType, setFilterGameType] = useState<string>('');
  const [filterFromDate, setFilterFromDate] = useState<string>('');
  const [filterToDate, setFilterToDate] = useState<string>('');
  
  // Chart filter state
  const [chartFilterGameType, setChartFilterGameType] = useState<string>('');
  
  const [isLoadingStats, setIsLoadingStats] = useState(true);
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  const [isLoadingQuestions, setIsLoadingQuestions] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const exportInProgress = useRef(false);
  const activeRoom = useRef('');
  const [error, setError] = useState('');

  // Load dashboard stats on mount
  useEffect(() => {
    loadDashboardStats();
    loadSessionTrend();
  }, []);

  // Reload session history when filter or page changes
  useEffect(() => {
    loadSessionHistory();
  }, [currentPage, filterGameType, filterFromDate, filterToDate]);

  const loadDashboardStats = async () => {
    try {
      setIsLoadingStats(true);
      const response = await apiService.getDashboardStats();
      setStats(response.data);
    } catch (err: any) {
      console.error('Failed to load dashboard stats:', err);
      setError(err.message || 'Failed to load statistics');
    } finally {
      setIsLoadingStats(false);
    }
  };

  const loadSessionHistory = async () => {
    try {
      setIsLoadingHistory(true);
      const filter: SessionHistoryFilter = {
        page: currentPage,
        size: 10,
        gameType: filterGameType || undefined,
        fromDate: filterFromDate || undefined,
        toDate: filterToDate || undefined,
      };
      const response = await apiService.getSessionHistory(filter);
      setSessionHistory(response.data.content);
      setTotalPages(response.data.totalPages);
    } catch (err: any) {
      console.error('Failed to load session history:', err);
    } finally {
      setIsLoadingHistory(false);
    }
  };

  const loadSessionTrend = async () => {
    try {
      const response = await apiService.getSessionTrend();
      setSessionTrend(response.data);
    } catch (err: any) {
      console.error('Failed to load session trend:', err);
    }
  };

  const loadQuestionAnalysisBySession = async (roomCode: string) => {
    try {
      setIsLoadingQuestions(true);
      const response = await apiService.getQuestionAnalysisBySession(roomCode);
      if (activeRoom.current === roomCode) setQuestionAnalysis(response.data);
    } catch (err: any) {
      console.error('Failed to load question analysis:', err);
      if (activeRoom.current === roomCode) setError(err.message || 'Không tải được phân tích câu hỏi.');
    } finally {
      if (activeRoom.current === roomCode) setIsLoadingQuestions(false);
    }
  };

  useEffect(() => {
    if (!selectedRoomCode) return;
    let dirty = true, running = false;
    const markDirty = () => { dirty = true; };
    const update = async () => {
      if (!dirty || running) return;
      dirty = false; running = true;
      try {
        const [questions, dashboard] = await Promise.all([apiService.getQuestionAnalysisBySession(selectedRoomCode), apiService.getDashboardStats()]);
        if (activeRoom.current === selectedRoomCode) {
          setQuestionAnalysis(questions.data);
          setStats(dashboard.data);
        }
      } catch { dirty = true; }
      finally { running = false; }
    };
    websocketService.on('analytics_updated', markDirty); websocketService.on('subscribed', markDirty); websocketService.on('game_ended', markDirty);
    websocketService.connect(selectedRoomCode);
    const timer = setInterval(update, 1000);
    return () => { clearInterval(timer); websocketService.off('analytics_updated', markDirty); websocketService.off('subscribed', markDirty); websocketService.off('game_ended', markDirty); websocketService.disconnect(); };
  }, [selectedRoomCode]);

  const handleSelectSession = (session: GameSessionHistory) => {
    activeRoom.current = session.roomCode;
    setSelectedRoomCode(session.roomCode);
    setSelectedSession(session);
    loadQuestionAnalysisBySession(session.roomCode);
  };

  const handleExportSessionAnalysis = async (roomCode: string, dataset?: 'players' | 'questions') => {
    if (exportInProgress.current) return;
    exportInProgress.current = true;
    setIsExporting(true);
    setExportError('');
    try {
      const blob = dataset ? await apiService.exportSessionCsv(roomCode, dataset) : await apiService.exportSessionAnalysis(roomCode);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = dataset ? `session_${roomCode}_${dataset}.csv` : `session_${roomCode}_analysis.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Không xuất được báo cáo. Hãy thử lại.');
    } finally {
      exportInProgress.current = false;
      setIsExporting(false);
    }
  };

  const handleFilterReset = () => {
    setFilterGameType('');
    setFilterFromDate('');
    setFilterToDate('');
    setCurrentPage(0);
  };

  // Prepare chart data with filter support
  const gameTypeData = stats ? Object.entries(stats.gameTypeDistribution)
    .filter(([name]) => !chartFilterGameType || name === chartFilterGameType)
    .map(([name, value]) => ({
      name: name.replace('_', ' '),
      value
    })) : [];

  // Diem trung binh theo loai game (BarChart moi)
  const averageScoreByTypeData = stats?.averageScoreByGameType ? Object.entries(stats.averageScoreByGameType)
    .filter(([type]) => !chartFilterGameType || type === chartFilterGameType)
    .map(([type, score]) => ({
      name: type.replace('_', ' '),
      score: Math.round(score * 100) / 100
    })) : [];

  // Session trend data - dung sessionTrend rieng, khong dung sessionHistory da phan trang
  const sessionTrendData = sessionTrend.slice(0, 20).reverse()
    .filter(session => !chartFilterGameType || session.gameType === chartFilterGameType)
    .map((session) => ({
      date: new Date(session.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      gameType: session.gameType,
      participants: session.participantCount,
      avgScore: Math.round(session.averageScore)
    }));

  // Tach trend theo tung loai game
  const trendByType: Record<string, { date: string; avgScore: number; participants: number }[]> = {};
  sessionTrendData.forEach((item) => {
    if (!trendByType[item.gameType]) {
      trendByType[item.gameType] = [];
    }
    trendByType[item.gameType].push({
      date: item.date,
      avgScore: item.avgScore,
      participants: item.participants
    });
  });

  // Merge data theo date cho LineChart (moi date co diem cua tung loai game)
  const dateMap = new Map<string, any>();
  sessionTrendData.forEach((item) => {
    if (!dateMap.has(item.date)) {
      dateMap.set(item.date, { date: item.date });
    }
    const entry = dateMap.get(item.date);
    entry[`${item.gameType}_score`] = item.avgScore;
    entry[`${item.gameType}_participants`] = item.participants;
  });
  const trendChartData = Array.from(dateMap.values());

  const chartIcon = (
    <svg className="w-7 h-7 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
    </svg>
  );

  return (
    <div className="min-h-screen bg-gray-50">
      <DashboardTopBar
        title="Analytics Dashboard"
        icon={chartIcon}
        onBackClick={() => navigate('/dashboard')}
      />

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-8 pt-28">
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded mb-6">
            {error}
          </div>
        )}

        {/* Overview Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 mb-1">Total Games</p>
                <p className="text-3xl font-bold text-gray-900">
                  {isLoadingStats ? '...' : stats?.totalGamesCreated || 0}
                </p>
              </div>
              <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
                <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 mb-1">Sessions Played</p>
                <p className="text-3xl font-bold text-gray-900">
                  {isLoadingStats ? '...' : stats?.totalSessionsPlayed || 0}
                </p>
              </div>
              <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
                <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 mb-1">Total Students</p>
                <p className="text-3xl font-bold text-gray-900">
                  {isLoadingStats ? '...' : stats?.totalStudentsParticipated || 0}
                </p>
              </div>
              <div className="w-12 h-12 bg-yellow-100 rounded-lg flex items-center justify-center">
                <svg className="w-6 h-6 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                </svg>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 mb-1">Average Score</p>
                <p className="text-3xl font-bold text-gray-900">
                  {isLoadingStats ? '...' : Math.round(stats?.averageScore || 0)}
                </p>
              </div>
              <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center">
                <svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
              </div>
            </div>
          </div>
        </div>

        {/* Chart Filter Bar */}
        <div className="bg-white rounded-lg shadow p-4 mb-6">
          <div className="flex items-center gap-4">
            <label className="text-sm font-medium text-gray-700">Filter Charts by Game Type:</label>
            <select
              value={chartFilterGameType}
              onChange={(e) => setChartFilterGameType(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            >
              <option value="">All Game Types</option>
              <option value="SPEED_QUIZ">Speed Quiz</option>
              <option value="MATCHING_PAIR">Matching Pair</option>
              <option value="CROSSWORD">Crossword</option>
            </select>
            {chartFilterGameType && (
              <button
                onClick={() => setChartFilterGameType('')}
                className="text-sm text-blue-600 hover:text-blue-800"
              >
                Clear Filter
              </button>
            )}
          </div>
        </div>

        {/* Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          {/* Game Type Distribution */}
          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Game Type Distribution</h3>
            {gameTypeData.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={gameTypeData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, percent }) => `${name} (${((percent || 0) * 100).toFixed(0)}%)`}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {gameTypeData.map((_entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-center text-gray-500 py-12">No data available</p>
            )}
          </div>

          {/* Average Score by Game Type - NEW */}
          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Average Score by Game Type</h3>
            {averageScoreByTypeData.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={averageScoreByTypeData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="score" fill="#3B82F6" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-center text-gray-500 py-12">No data available</p>
            )}
          </div>
        </div>

        {/* Session Trend by Game Type - UPDATED */}
        <div className="bg-white rounded-lg shadow p-6 mb-8">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Session Trends by Game Type</h3>
          {trendChartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={350}>
              <LineChart data={trendChartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="SPEED_QUIZ_score" stroke="#3B82F6" name="Speed Quiz Score" strokeWidth={2} />
                <Line type="monotone" dataKey="MATCHING_PAIR_score" stroke="#10B981" name="Matching Pair Score" strokeWidth={2} />
                <Line type="monotone" dataKey="CROSSWORD_score" stroke="#F59E0B" name="Crossword Score" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-center text-gray-500 py-12">No trend data available</p>
          )}
        </div>

        {/* Session History Table with Filter */}
        <div className="bg-white rounded-lg shadow mb-8">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Game Session History</h3>
            
            {/* Filter Controls */}
            <div className="flex flex-wrap gap-4 items-end">
              <div className="flex-1 min-w-[200px]">
                <label className="block text-sm font-medium text-gray-700 mb-1">Game Type</label>
                <select
                  value={filterGameType}
                  onChange={(e) => { setFilterGameType(e.target.value); setCurrentPage(0); }}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">All Types</option>
                  <option value="SPEED_QUIZ">Speed Quiz</option>
                  <option value="MATCHING_PAIR">Matching Pair</option>
                  <option value="CROSSWORD">Crossword</option>
                </select>
              </div>
              
              <div className="flex-1 min-w-[200px]">
                <label className="block text-sm font-medium text-gray-700 mb-1">From Date</label>
                <input
                  type="date"
                  value={filterFromDate}
                  onChange={(e) => { setFilterFromDate(e.target.value); setCurrentPage(0); }}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              
              <div className="flex-1 min-w-[200px]">
                <label className="block text-sm font-medium text-gray-700 mb-1">To Date</label>
                <input
                  type="date"
                  value={filterToDate}
                  onChange={(e) => { setFilterToDate(e.target.value); setCurrentPage(0); }}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              
              <button
                onClick={handleFilterReset}
                className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition"
              >
                Reset Filter
              </button>
            </div>
          </div>
          
          <div className="overflow-x-auto">
            {isLoadingHistory ? (
              <p className="text-center text-gray-500 py-8">Loading...</p>
            ) : sessionHistory.length === 0 ? (
              <p className="text-center text-gray-500 py-8">No sessions yet. Create your first game!</p>
            ) : (
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Room Code</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Artifact Title</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Type</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Participants</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Avg Score</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {sessionHistory.map((session) => (
                    <tr 
                      key={session.roomCode} 
                      onClick={() => handleSelectSession(session)}
                      className={`cursor-pointer transition ${
                        selectedRoomCode === session.roomCode 
                          ? 'bg-blue-50 hover:bg-blue-100' 
                          : 'hover:bg-gray-50'
                      }`}
                    >
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                        {session.roomCode}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900">{session.artifactTitle}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                        <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded">
                          {session.gameType.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                        {new Date(session.createdAt).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                        {session.participantCount}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                        {Math.round(session.averageScore)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm">
                        <span className={`px-2 py-1 rounded ${
                          session.hasStarted
                            ? 'bg-green-100 text-green-800'
                            : 'bg-gray-100 text-gray-800'
                        }`}>
                          {session.hasStarted ? 'Played' : 'Not Started'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          
          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="px-6 py-4 border-t border-gray-200 flex justify-between items-center">
              <div className="text-sm text-gray-600">
                Page {currentPage + 1} of {totalPages}
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setCurrentPage(Math.max(0, currentPage - 1))}
                  disabled={currentPage === 0}
                  className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition"
                >
                  Previous
                </button>
                <button
                  onClick={() => setCurrentPage(Math.min(totalPages - 1, currentPage + 1))}
                  disabled={currentPage >= totalPages - 1}
                  className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Question Analysis Section */}
        <div className="bg-white rounded-lg shadow">
          <div className="px-6 py-4 border-b border-gray-200">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Phân tích câu trả lời</h3>
                {selectedSession && (
                  <p className="text-sm text-gray-600">
                    {selectedSession.legacy && <strong className="mr-2 text-error">Dữ liệu lịch sử chưa xác minh</strong>} Phiên đang phân tích: <span className="font-medium">{selectedSession.roomCode}</span> - {selectedSession.artifactTitle}
                  </p>
                )}
              </div>
              {selectedSession?.gameType === 'MATCHING_PAIR' && <p className="text-sm text-on-surface-variant">Tỷ lệ đúng tính theo lần thử đầu tiên của mỗi người chơi/cặp.</p>}
              {selectedRoomCode && <div className="flex flex-wrap gap-2"><button disabled={isExporting} className="rounded-xl border border-outline-variant px-3 py-2 text-sm disabled:opacity-50" onClick={() => void handleExportSessionAnalysis(selectedRoomCode, 'players')}>CSV bảng điểm</button><button disabled={isExporting} className="rounded-xl border border-outline-variant px-3 py-2 text-sm disabled:opacity-50" onClick={() => void handleExportSessionAnalysis(selectedRoomCode, 'questions')}>CSV câu hỏi</button></div>}
              {selectedRoomCode && (
                <button
                  onClick={() => handleExportSessionAnalysis(selectedRoomCode)}
                  disabled={isExporting}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition flex items-center gap-2 disabled:opacity-50"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  Xuất Excel
                </button>
              )}
            </div>
            {isExporting && <p role="status" className="mt-2 text-sm text-gray-600">Đang xuất…</p>}
            {exportError && <p role="alert" className="mt-2 text-sm text-error">{exportError}</p>}
          </div>
          <div className="p-6">
            {isLoadingQuestions ? (
              <p className="text-center text-gray-500 py-8">Loading analysis...</p>
            ) : questionAnalysis.length === 0 ? (
              <p className="text-center text-gray-500 py-8">
                {selectedRoomCode ? 'No question data available for this session' : 'Select a session from the table above to view question analysis'}
              </p>
            ) : (
              <div className="space-y-4">
                {questionAnalysis.map((q) => {
                  const correctPercent = q.totalAnswers > 0 && q.correctRate != null ? q.correctRate * 100 : null;
                  const correct = q.correctAnswers ?? Math.round((q.correctRate ?? 0) * q.totalAnswers);
                  const incorrect = q.incorrectAnswers ?? (q.totalAnswers - correct);
                  const incorrectPercent = correctPercent === null ? null : (q.incorrectRate ?? incorrect / q.totalAnswers) * 100;
                  const [cardColor, badgeColor] = correctPercent === null
                    ? ['bg-gray-50 border-gray-200', 'bg-gray-100 text-gray-700']
                    : correctPercent >= 70
                    ? ['bg-green-50 border-green-300', 'bg-green-100 text-green-800']
                    : correctPercent >= 41
                    ? ['bg-yellow-50 border-yellow-300', 'bg-yellow-100 text-yellow-800']
                    : ['bg-red-50 border-red-300', 'bg-red-100 text-red-800'];
                  
                  return (
                    <div
                      key={`${q.contentVersion}-${q.questionIndex}`}
                      className={`border rounded-lg p-4 ${cardColor}`}
                    >
                      <div className="flex justify-between items-start mb-2">
                        <p className="font-medium text-gray-900">
                          {q.questionText}
                        </p>
                        <span className={`px-3 py-1 rounded text-sm font-medium ${badgeColor}`}>
                          {correctPercent === null ? 'Chưa có câu trả lời' : `${correctPercent.toFixed(1)}% đúng trên số đã trả lời`}
                        </span>
                      </div>
                      <p className="text-sm text-gray-600">Đã trả lời: {q.totalAnswers} / {q.totalParticipants} · Chưa trả lời: {q.unanswered}</p>
                      {incorrectPercent !== null && <p className="mt-1 text-sm">
                        {correct} lượt đúng · {incorrect} lượt sai ({incorrectPercent.toFixed(1)}%)
                      </p>}
                      {q.answerBreakdown && q.totalAnswers > 0 && <ul className="mt-3 space-y-1 text-sm">
                        {q.answerBreakdown.map((choice, index) => <li key={index} className="flex justify-between gap-4 rounded-lg bg-white/80 px-3 py-2">
                          <span className="break-words">{choice.label}{choice.correct && <strong className="ml-2 text-green-800">Đáp án đúng</strong>}</span>
                          <span className="shrink-0">{choice.count} lượt</span>
                        </li>)}
                      </ul>}
                      {q.legacy && <p className="mt-2 text-sm text-gray-600">Dữ liệu cũ thiếu bản lưu đáp án để hiển thị phân bố.</p>}
                      {correctPercent !== null && correctPercent <= 40 && (
                        <p className="text-sm text-red-600 mt-2">
                          Tỷ lệ đúng thấp. Hãy xem lại nội dung hoặc cách diễn đạt câu hỏi.
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
