import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { apiService } from '../../services/api';
import { websocketService } from '../../services/websocket';
import { useAuth } from '../../context/AuthContext';
import type { GameRoom, JoinRoomRequest, JoinRoomResponse } from '../../types';

const PARTICIPANT_STORAGE_KEY = (roomCode: string) =>
  `eduartifact_participant_${roomCode}`;

interface StoredParticipant {
  participantId: string;
  playerName: string;
}

export default function GameLobbyPage() {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [room, setRoom] = useState<GameRoom | null>(null);
  const [playerName, setPlayerName] = useState('');
  const [joinResponse, setJoinResponse] = useState<JoinRoomResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isJoining, setIsJoining] = useState(false);
  const [error, setError] = useState('');
  const [isStarting, setIsStarting] = useState(false);
  const [isEnding, setIsEnding] = useState(false);

  // Khoi tao: load room + kiem tra participant da luu
  useEffect(() => {
    if (!code) return;
    init();

    return () => {
      // Cleanup: disconnect WebSocket when leaving page
      websocketService.disconnect();
    };
  }, [code]);

  const init = async () => {
    if (!code) return;

    // Check xem da join phong nay chua
    const stored = getStoredParticipant(code);
    if (stored) {
      setPlayerName(stored.playerName);
      await loadRoom();
      return;
    }

    await loadRoom();
  };

  const loadRoom = async () => {
    if (!code) return;
    try {
      const response = await apiService.getRoomByCode(code);
      setRoom(response.data);

      // Neu room dang PLAYING va da co participant -> chuyen sang play
      if (response.data.status === 'PLAYING' && getStoredParticipant(code)) {
        navigate(`/game/${code}/play`);
        return;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Room not found');
    } finally {
      setIsLoading(false);
    }
  };

  // Polling trang thai phong khi da join -> REPLACED BY WEBSOCKET
  useEffect(() => {
    if (!joinResponse || !code) return;

    // Connect to WebSocket for real-time updates
    websocketService.connect(code);

    // Handle game started event
    const handleGameStarted = () => {
      console.log('[GameLobby] Game started, navigating to play page');
      navigate(`/game/${code}/play`);
    };

    // Handle game ended event
    const handleGameEnded = () => {
      console.log('[GameLobby] Game ended');
      setError('Game da ket thuc.');
      clearStoredParticipant(code);
    };

    // Handle participant joined event
    const handleParticipantJoined = (data: any) => {
      console.log('[GameLobby] Participant joined:', data);
      if (data.participantCount !== undefined) {
        setRoom((prev) => prev ? { ...prev, participantCount: data.participantCount } : prev);
      }
    };

    // Register event handlers
    websocketService.on('game_started', handleGameStarted);
    websocketService.on('game_ended', handleGameEnded);
    websocketService.on('participant_joined', handleParticipantJoined);

    // Cleanup
    return () => {
      websocketService.off('game_started', handleGameStarted);
      websocketService.off('game_ended', handleGameEnded);
      websocketService.off('participant_joined', handleParticipantJoined);
    };
  }, [joinResponse, code, navigate]);

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code || !playerName.trim()) return;

    setIsJoining(true);
    setError('');

    try {
      const request: JoinRoomRequest = { playerName: playerName.trim() };
      const response = await apiService.joinRoom(code, request);
      const joinData = response.data;
      setJoinResponse(joinData);

      // Luu participantId vao localStorage
      const stored: StoredParticipant = {
        participantId: joinData.participantId,
        playerName: joinData.playerName,
      };
      localStorage.setItem(PARTICIPANT_STORAGE_KEY(code), JSON.stringify(stored));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to join room');
    } finally {
      setIsJoining(false);
    }
  };

  const handleStartGame = async () => {
    if (!code || !room || !isHost) return;

    setIsStarting(true);
    setError('');

    try {
      await apiService.startGame(code);
      // WebSocket will broadcast to all players
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start game');
    } finally {
      setIsStarting(false);
    }
  };

  const handleEndGame = async () => {
    if (!code || !room || !isHost) return;

    setIsEnding(true);
    setError('');

    try {
      await apiService.endGame(code);
      navigate(`/game/${code}/leaderboard`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to end game');
    } finally {
      setIsEnding(false);
    }
  };

  const handleExportResults = async () => {
    if (!code || !room || !isHost) return;

    try {
      const token = localStorage.getItem('token');
      if (!token) {
        setError('Authentication required to export results');
        return;
      }

      const response = await fetch(`http://localhost:8080/api/rooms/${code}/export`, {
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
      a.download = `game_${code}_results.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to export results');
    }
  };

  // Check if current user is the host
  const isHost = user && room && user.userId === room.hostUserId;

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      WAITING: 'bg-yellow-100 text-yellow-800',
      PLAYING: 'bg-green-100 text-green-800',
      FINISHED: 'bg-gray-100 text-gray-800',
    };
    return colors[status] || 'bg-gray-100 text-gray-800';
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary-50 to-secondary-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  if (error && !room) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary-50 to-secondary-50 flex items-center justify-center">
        <div className="bg-white rounded-xl shadow-lg p-8 max-w-md w-full text-center">
          <svg className="mx-auto h-16 w-16 text-red-500 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Room Not Found</h2>
          <p className="text-gray-600 mb-6">{error}</p>
          <button
            onClick={() => navigate('/')}
            className="py-2 px-6 bg-primary-600 text-white font-medium rounded-lg hover:bg-primary-700 transition"
          >
            Go to Dashboard
          </button>
        </div>
      </div>
    );
  }

  if (joinResponse) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary-50 to-secondary-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-xl shadow-lg p-8 max-w-md w-full text-center">
          <svg className="mx-auto h-16 w-16 text-green-500 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Welcome, {joinResponse.playerName}!</h2>
          <p className="text-gray-600 mb-6">You have joined the game room successfully.</p>

          <div className="bg-gray-50 rounded-lg p-4 mb-6">
            <p className="text-sm text-gray-500">Game</p>
            <p className="text-lg font-semibold text-gray-900">{joinResponse.artifactTitle}</p>
            <p className="text-xs text-gray-500 mt-1">Type: {joinResponse.artifactType}</p>
          </div>

          <div className="mb-6">
            <p className="text-sm text-gray-500 mb-2">Waiting for the game to start...</p>
            <div className="flex justify-center gap-2">
              <div className="w-3 h-3 bg-primary-500 rounded-full animate-bounce" style={{ animationDelay: '0s' }}></div>
              <div className="w-3 h-3 bg-primary-500 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
              <div className="w-3 h-3 bg-primary-500 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
            </div>
          </div>

          <p className="text-sm text-gray-500">
            Room code: <span className="font-mono font-bold text-primary-600">{joinResponse.roomCode}</span>
          </p>

          {/* Show host controls if user is the host */}
          {isHost && room && (
            <div className="mt-6 pt-6 border-t border-gray-200">
              <p className="text-sm text-gray-700 mb-4 font-semibold">Host Controls</p>
              {room.status === 'WAITING' && (
                <button
                  onClick={handleStartGame}
                  disabled={isStarting}
                  className="w-full py-3 px-4 bg-green-600 text-white font-medium rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
                >
                  {isStarting ? 'Starting...' : 'Start Game'}
                </button>
              )}
              {room.status === 'PLAYING' && (
                <button
                  onClick={handleEndGame}
                  disabled={isEnding}
                  className="w-full py-3 px-4 bg-red-600 text-white font-medium rounded-lg hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
                >
                  {isEnding ? 'Ending...' : 'End Game'}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 to-secondary-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-lg p-8 max-w-md w-full">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-primary-600 mb-2">EduArtifact</h1>
          <p className="text-gray-600">Join the Game</p>
        </div>

        {room && (
          <div className="mb-6 p-4 bg-gray-50 rounded-lg">
            <div className="flex justify-between items-center mb-2">
              <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(room.status)}`}>
                {room.status === 'WAITING' ? 'Waiting' : room.status === 'PLAYING' ? 'Playing' : 'Finished'}
              </span>
              <span className="text-2xl font-mono font-bold text-primary-600">{room.roomCode}</span>
            </div>
            <h2 className="text-xl font-semibold text-gray-900">{room.artifactTitle}</h2>
            <p className="text-sm text-gray-500 mt-1">Type: {room.artifactType}</p>
            {room.participantCount > 0 && (
              <p className="text-sm text-gray-600 mt-2">
                {room.participantCount} {room.participantCount === 1 ? 'player' : 'players'} waiting
              </p>
            )}
          </div>
        )}

        {error && (
          <div className="mb-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
            {error}
          </div>
        )}

        {/* Host controls - Show if user is logged in and is the host */}
        {isHost && room && (
          <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <p className="text-sm font-semibold text-blue-900 mb-3 flex items-center gap-2">
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-6-3a2 2 0 11-4 0 2 2 0 014 0zm-2 4a5 5 0 00-4.546 2.916A5.986 5.986 0 0010 16a5.986 5.986 0 004.546-2.084A5 5 0 0010 11z" clipRule="evenodd" />
              </svg>
              Host Controls
            </p>
            {room.status === 'WAITING' && (
              <button
                onClick={handleStartGame}
                disabled={isStarting || room.participantCount === 0}
                className="w-full py-3 px-4 bg-green-600 text-white font-medium rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
              >
                {isStarting ? 'Starting...' : 'Start Game'}
              </button>
            )}
            {room.status === 'PLAYING' && (
              <button
                onClick={handleEndGame}
                disabled={isEnding}
                className="w-full py-3 px-4 bg-red-600 text-white font-medium rounded-lg hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
              >
                {isEnding ? 'Ending...' : 'End Game'}
              </button>
            )}
            {(room.status === 'PLAYING' || room.status === 'FINISHED') && (
              <button
                onClick={handleExportResults}
                className="w-full mt-3 py-3 px-4 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition flex items-center justify-center gap-2"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                Export Results to Excel
              </button>
            )}
            {room.status === 'WAITING' && room.participantCount === 0 && (
              <p className="text-xs text-blue-700 mt-2">Waiting for players to join...</p>
            )}
          </div>
        )}

        {/* Join form - Show only if not host or if host wants to participate */}
        {!isHost && (
          <form onSubmit={handleJoinRoom}>
            <div className="mb-6">
              <label htmlFor="playerName" className="block text-sm font-medium text-gray-700 mb-2">
                Enter your name
              </label>
              <input
                id="playerName"
                type="text"
                required
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 text-center text-lg"
                placeholder="Your name"
                minLength={2}
                maxLength={50}
              />
            </div>

            <button
              type="submit"
              disabled={isJoining || room?.status === 'FINISHED'}
              className="w-full py-3 px-4 bg-primary-600 text-white font-medium rounded-lg hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
            >
              {isJoining ? 'Joining...' : 'Join Game'}
            </button>
          </form>
        )}

        {isHost && (
          <div className="text-center text-sm text-gray-600 mb-4">
            You are the host of this game room
          </div>
        )}

        <button
          onClick={() => navigate('/')}
          className="w-full mt-4 py-2 px-4 text-gray-600 hover:text-gray-900 transition"
        >
          Back to Home
        </button>
      </div>
    </div>
  );
}

function getStoredParticipant(roomCode: string): StoredParticipant | null {
  try {
    const raw = localStorage.getItem(PARTICIPANT_STORAGE_KEY(roomCode));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function clearStoredParticipant(roomCode: string) {
  localStorage.removeItem(PARTICIPANT_STORAGE_KEY(roomCode));
}