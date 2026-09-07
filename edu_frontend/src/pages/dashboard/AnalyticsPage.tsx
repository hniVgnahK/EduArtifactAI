import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import axios from 'axios';
import {
  LineChart, Line, PieChart, Pie,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer, Cell
} from 'recharts';

interface DashboardStats {
  totalGamesCreated: number;
  totalSessionsPlayed: number;
  totalStudentsParticipated: number;
  averageScore: number;
  gameTypeDistribution: Record<string, number>;
}

interface GameSessionHistory {
  roomCode: string;
  artifactTitle: string;
  gameType: string;
  createdAt: string;
  participantCount: number;
  averageScore: number;
  hasStarted: boolean;
}

interface QuestionAnalysis {
  questionIndex: number;
  questionText: string;
  correctRate: number;
  totalAnswers: number;
  answerDistribution: Record<string, number>;
}

const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6'];

export default function AnalyticsPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [sessionHistory, setSessionHistory] = useState<GameSessionHistory[]>([]);
  const [selectedArtifactId, setSelectedArtifactId] = useState<string>('');
  const [questionAnalysis, setQuestionAnalysis] = useState<QuestionAnalysis[]>([]);
  
  const [isLoadingStats, setIsLoadingStats] = useState(true);
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  const [isLoadingQuestions, setIsLoadingQuestions] = useState(false);
  const [error, setError] = useState('');

  // Load dashboard stats on mount
  useEffect(() => {
    loadDashboardStats();
    loadSessionHistory();
  }, []);

  const loadDashboardStats = async () => {
    try {
      setIsLoadingStats(true);
      const token = localStorage.getItem('token');
      const response = await axios.get('/api/analytics/dashboard', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setStats(response.data);
    } catch (err: any) {
      console.error('Failed to load dashboard stats:', err);
      setError(err.response?.data?.message || 'Failed to load statistics');
    } finally {
      setIsLoadingStats(false);
    }
  };

  const loadSessionHistory = async () => {
    try {
      setIsLoadingHistory(true);
      const token = localStorage.getItem('token');
      const response = await axios.get('/api/analytics/sessions', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setSessionHistory(response.data);
    } catch (err: any) {
      console.error('Failed to load session history:', err);
    } finally {
      setIsLoadingHistory(false);
    }
  };

  const loadQuestionAnalysis = async (artifactId: string) => {
    try {
      setIsLoadingQuestions(true);
      const token = localStorage.getItem('token');
      const response = await axios.get(`/api/analytics/artifacts/${artifactId}/questions`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setQuestionAnalysis(response.data);
    } catch (err: any) {
      console.error('Failed to load question analysis:', err);
      setError(err.response?.data?.message || 'Failed to load question analysis');
    } finally {
      setIsLoadingQuestions(false);
    }
  };

  const handleExportArtifactAnalysis = async (artifactId: string) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        setError('Authentication required to export analysis');
        return;
      }

      const response = await fetch(`http://localhost:8080/api/analytics/artifacts/${artifactId}/export`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error('Export failed');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `artifact_${artifactId}_analysis.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to export analysis');
    }
  };

  const handleSelectArtifact = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const artifactId = e.target.value;
    setSelectedArtifactId(artifactId);
    if (artifactId) {
      loadQuestionAnalysis(artifactId);
    } else {
      setQuestionAnalysis([]);
    }
  };

  // Prepare chart data
  const gameTypeData = stats ? Object.entries(stats.gameTypeDistribution).map(([name, value]) => ({
    name: name.replace('_', ' '),
    value
  })) : [];

  const sessionTrendData = sessionHistory.slice(0, 10).reverse().map((session, index) => ({
    name: `Session ${index + 1}`,
    participants: session.participantCount,
    avgScore: Math.round(session.averageScore)
  }));

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-4">
              <button
                onClick={() => navigate('/dashboard')}
                className="text-gray-600 hover:text-gray-900"
              >
                ← Back
              </button>
              <h1 className="text-2xl font-bold text-primary-600">Analytics Dashboard</h1>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-sm text-gray-600">Welcome, {user?.username}</span>
              <button
                onClick={logout}
                className="text-sm text-gray-600 hover:text-gray-900 transition"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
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

          {/* Session Trend */}
          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Recent Session Trends</h3>
            {sessionTrendData.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={sessionTrendData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis yAxisId="left" />
                  <YAxis yAxisId="right" orientation="right" />
                  <Tooltip />
                  <Legend />
                  <Line yAxisId="left" type="monotone" dataKey="participants" stroke="#3B82F6" name="Participants" />
                  <Line yAxisId="right" type="monotone" dataKey="avgScore" stroke="#10B981" name="Avg Score" />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-center text-gray-500 py-12">No sessions yet</p>
            )}
          </div>
        </div>

        {/* Session History Table */}
        <div className="bg-white rounded-lg shadow mb-8">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-semibold text-gray-900">Game Session History</h3>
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
                    <tr key={session.roomCode} className="hover:bg-gray-50">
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
        </div>

        {/* Question Analysis Section */}
        <div className="bg-white rounded-lg shadow">
          <div className="px-6 py-4 border-b border-gray-200">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold text-gray-900">Question Analysis</h3>
              {selectedArtifactId && (
                <button
                  onClick={() => handleExportArtifactAnalysis(selectedArtifactId)}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition flex items-center gap-2"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  Export Analysis
                </button>
              )}
            </div>
            <div className="flex gap-4 items-center">
              <label className="text-sm font-medium text-gray-700">Select Artifact:</label>
              <select
                value={selectedArtifactId}
                onChange={handleSelectArtifact}
                className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
              >
                <option value="">-- Choose an artifact --</option>
                {sessionHistory.map((session) => (
                  <option key={session.roomCode} value={session.roomCode}>
                    {session.artifactTitle} ({session.roomCode})
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="p-6">
            {isLoadingQuestions ? (
              <p className="text-center text-gray-500 py-8">Loading analysis...</p>
            ) : questionAnalysis.length === 0 ? (
              <p className="text-center text-gray-500 py-8">
                {selectedArtifactId ? 'No question data available for this artifact' : 'Select an artifact to view question analysis'}
              </p>
            ) : (
              <div className="space-y-4">
                {questionAnalysis.map((q) => (
                  <div
                    key={q.questionIndex}
                    className={`border rounded-lg p-4 ${
                      q.correctRate < 50 ? 'border-red-300 bg-red-50' : 'border-gray-200'
                    }`}
                  >
                    <div className="flex justify-between items-start mb-2">
                      <p className="font-medium text-gray-900">
                        Question {q.questionIndex + 1}: {q.questionText}
                      </p>
                      <span className={`px-3 py-1 rounded text-sm font-medium ${
                        q.correctRate >= 80
                          ? 'bg-green-100 text-green-800'
                          : q.correctRate >= 50
                          ? 'bg-yellow-100 text-yellow-800'
                          : 'bg-red-100 text-red-800'
                      }`}>
                        {q.correctRate.toFixed(1)}% correct
                      </span>
                    </div>
                    <p className="text-sm text-gray-600">Total answers: {q.totalAnswers}</p>
                    {q.correctRate < 50 && (
                      <p className="text-sm text-red-600 mt-2">
                        ⚠️ This question has a low correct rate. Consider reviewing the content or rephrasing the question.
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
