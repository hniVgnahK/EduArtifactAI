import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { apiService } from '../../services/api';
import { websocketService } from '../../services/websocket';
import { useAuth } from '../../context/AuthContext';
import Button3D from '../../components/ui/Button3D';
import Badge from '../../components/ui/Badge';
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

  const getArtifactTypeIcon = (type: string) => {
    const icons: Record<string, string> = {
      SPEED_QUIZ: 'bolt',
      MATCHING_PAIR: 'link',
      CROSSWORD: 'grid_on',
    };
    return icons[type] || 'sports_esports';
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-surface font-jakarta flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 mx-auto mb-unit-md rounded-full border-4 border-primary/30 border-t-primary animate-spin"></div>
          <p className="text-body-md text-on-surface-variant">Đang tải phòng game...</p>
        </div>
      </div>
    );
  }

  if (error && !room) {
    return (
      <div className="min-h-screen bg-surface font-jakarta flex items-center justify-center p-4">
        {/* Ambient background */}
        <div className="fixed top-20 left-1/4 w-96 h-96 bg-error/5 rounded-full blur-3xl pointer-events-none -z-10"></div>
        
        <div className="bg-surface-container-lowest rounded-3xl shadow-xl p-unit-2xl max-w-md w-full text-center">
          <div className="w-20 h-20 mx-auto mb-unit-md rounded-full bg-error-container flex items-center justify-center">
            <span className="material-symbols-outlined text-error text-[40px]">error</span>
          </div>
          <h2 className="font-rubik text-headline-md text-on-surface mb-unit-sm">Không tìm thấy phòng</h2>
          <p className="font-jakarta text-body-md text-on-surface-variant mb-unit-xl">{error}</p>
          <Button3D variant="primary" size="lg" fullWidth onClick={() => navigate('/')}>
            <span className="material-symbols-outlined text-[20px]">home</span>
            Về trang chủ
          </Button3D>
        </div>
      </div>
    );
  }

  if (joinResponse) {
    return (
      <div className="min-h-screen bg-surface font-jakarta flex items-center justify-center p-4">
        {/* Ambient background blobs */}
        <div className="fixed -top-24 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-3xl pointer-events-none -z-10"></div>
        <div className="fixed top-1/2 -right-24 w-80 h-80 bg-secondary-container/20 rounded-full blur-3xl pointer-events-none -z-10"></div>

        <div className="bg-surface-container-lowest rounded-3xl shadow-xl p-unit-2xl max-w-lg w-full">
          {/* Success icon */}
          <div className="text-center mb-unit-lg">
            <div className="w-20 h-20 mx-auto mb-unit-md rounded-full bg-tertiary-fixed flex items-center justify-center shadow-3d-md shadow-[#005236]">
              <span className="material-symbols-outlined text-tertiary text-[40px]">check_circle</span>
            </div>
            <h2 className="font-rubik text-headline-lg text-on-surface mb-unit-xs">
              Chào mừng, {joinResponse.playerName}! 👋
            </h2>
            <p className="font-jakarta text-body-md text-on-surface-variant">
              Bạn đã tham gia phòng thành công
            </p>
          </div>

          {/* Game info card */}
          <div className="bg-surface-container rounded-2xl p-unit-lg mb-unit-lg border border-surface-container-high">
            <div className="flex items-start gap-unit-sm mb-unit-sm">
              <div className="w-12 h-12 rounded-xl bg-primary-fixed flex items-center justify-center flex-shrink-0">
                <span className="material-symbols-outlined text-primary text-[24px]">
                  {getArtifactTypeIcon(joinResponse.artifactType)}
                </span>
              </div>
              <div className="flex-1">
                <p className="font-rubik text-headline-sm text-on-surface mb-unit-2xs">
                  {joinResponse.artifactTitle}
                </p>
                <Badge variant="primary" size="sm">
                  {joinResponse.artifactType.replace('_', ' ')}
                </Badge>
              </div>
            </div>
          </div>

          {/* Waiting animation */}
          <div className="text-center mb-unit-lg">
            <p className="font-jakarta text-body-md text-on-surface-variant mb-unit-md">
              Đang chờ host bắt đầu game...
            </p>
            <div className="flex justify-center gap-unit-xs">
              <div className="w-3 h-3 bg-primary rounded-full animate-bounce" style={{ animationDelay: '0s' }}></div>
              <div className="w-3 h-3 bg-primary rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
              <div className="w-3 h-3 bg-primary rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
            </div>
          </div>

          {/* Room code badge */}
          <div className="flex items-center justify-center gap-unit-sm mb-unit-lg">
            <span className="font-jakarta text-body-sm text-on-surface-variant">Mã phòng:</span>
            <Badge variant="primary" size="md">
              <span className="material-symbols-outlined text-[16px]">tag</span>
              <span className="font-mono tracking-wider">{joinResponse.roomCode}</span>
            </Badge>
          </div>

          {/* Host controls */}
          {isHost && room && (
            <div className="pt-unit-lg border-t border-surface-container-high">
              <div className="flex items-center gap-unit-xs mb-unit-md">
                <span className="material-symbols-outlined text-primary text-[20px]">admin_panel_settings</span>
                <p className="font-rubik text-label-lg text-on-surface">Điều khiển Host</p>
              </div>
              
              {room.status === 'WAITING' && (
                <Button3D
                  variant="tertiary"
                  size="lg"
                  fullWidth
                  onClick={handleStartGame}
                  disabled={isStarting}
                  icon={<span className="material-symbols-outlined text-[20px]">play_arrow</span>}
                >
                  {isStarting ? 'Đang bắt đầu...' : `Bắt đầu game (${room.participantCount || 0} người chơi)`}
                </Button3D>
              )}
              
              {room.status === 'PLAYING' && (
                <Button3D
                  variant="secondary"
                  size="lg"
                  fullWidth
                  onClick={handleEndGame}
                  disabled={isEnding}
                  icon={<span className="material-symbols-outlined text-[20px]">stop</span>}
                >
                  {isEnding ? 'Đang kết thúc...' : 'Kết thúc game'}
                </Button3D>
              )}
            </div>
          )}

          {/* Exit button */}
          <button
            onClick={() => navigate('/')}
            className="w-full mt-unit-md py-unit-sm text-center font-jakarta text-body-sm text-on-surface-variant hover:text-on-surface transition"
          >
            Rời phòng
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface font-jakarta flex items-center justify-center p-4">
      {/* Ambient background blobs */}
      <div className="fixed -top-24 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-3xl pointer-events-none -z-10"></div>
      <div className="fixed top-1/2 -right-24 w-80 h-80 bg-secondary-container/20 rounded-full blur-3xl pointer-events-none -z-10"></div>

      <div className="bg-surface-container-lowest rounded-3xl shadow-xl p-unit-2xl max-w-lg w-full">
        {/* Header with logo */}
        <div className="text-center mb-unit-xl">
          <div className="inline-flex items-center gap-unit-sm mb-unit-md">
            <div className="w-14 h-14 rounded-2xl bg-primary flex items-center justify-center shadow-3d-md shadow-primary-dark">
              <span className="material-symbols-outlined text-on-primary text-[32px]">sports_esports</span>
            </div>
            <div className="flex flex-col leading-tight text-left">
              <span className="font-rubik text-2xl font-bold text-primary tracking-tight">EduArtifact</span>
              <span className="font-rubik text-xs font-extrabold uppercase tracking-wider text-secondary">Play Arena</span>
            </div>
          </div>
          
          <h1 className="font-rubik text-headline-lg text-on-surface tracking-tight mb-unit-xs">
            Tham gia phòng chơi
          </h1>
          <p className="font-jakarta text-body-md text-on-surface-variant">
            Nhập tên của bạn để bắt đầu
          </p>
        </div>

        {/* Room info card */}
        {room && (
          <div className="bg-surface-container rounded-2xl p-unit-lg mb-unit-lg border border-surface-container-high">
            <div className="flex items-start justify-between mb-unit-sm">
              <Badge 
                variant={room.status === 'WAITING' ? 'neutral' : room.status === 'PLAYING' ? 'tertiary' : 'neutral'}
                icon={<span className="material-symbols-outlined text-[16px]">
                  {room.status === 'WAITING' ? 'schedule' : room.status === 'PLAYING' ? 'play_arrow' : 'check_circle'}
                </span>}
              >
                {room.status === 'WAITING' ? 'Đang chờ' : room.status === 'PLAYING' ? 'Đang chơi' : 'Đã kết thúc'}
              </Badge>
              
              <Badge variant="primary" size="sm">
                <span className="material-symbols-outlined text-[14px]">tag</span>
                <span className="font-mono tracking-wider">{room.roomCode}</span>
              </Badge>
            </div>
            
            <div className="flex items-start gap-unit-sm">
              <div className="w-12 h-12 rounded-xl bg-primary-fixed flex items-center justify-center flex-shrink-0">
                <span className="material-symbols-outlined text-primary text-[24px]">
                  {getArtifactTypeIcon(room.artifactType)}
                </span>
              </div>
              <div className="flex-1">
                <h2 className="font-rubik text-headline-sm text-on-surface mb-unit-2xs">
                  {room.artifactTitle}
                </h2>
                <p className="font-jakarta text-body-sm text-on-surface-variant">
                  {room.artifactType.replace('_', ' ')}
                </p>
              </div>
            </div>
            
            {room.participantCount > 0 && (
              <div className="mt-unit-sm pt-unit-sm border-t border-surface-container-high">
                <div className="flex items-center gap-unit-xs text-on-surface-variant">
                  <span className="material-symbols-outlined text-[18px]">group</span>
                  <span className="font-jakarta text-body-sm">
                    {room.participantCount} người đang chờ
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Error message */}
        {error && (
          <div className="mb-unit-lg bg-error-container border-2 border-error text-error px-unit-md py-unit-sm rounded-xl font-jakarta text-body-sm">
            {error}
          </div>
        )}

        {/* Host controls card */}
        {isHost && room && (
          <div className="mb-unit-lg p-unit-lg bg-primary-fixed/30 border border-primary-fixed rounded-2xl">
            <div className="flex items-center gap-unit-xs mb-unit-md">
              <span className="material-symbols-outlined text-primary text-[20px]">admin_panel_settings</span>
              <p className="font-rubik text-label-lg text-on-primary-container">Điều khiển Host</p>
            </div>
            
            {room.status === 'WAITING' && (
              <Button3D
                variant="tertiary"
                size="lg"
                fullWidth
                onClick={handleStartGame}
                disabled={isStarting || room.participantCount === 0}
                icon={<span className="material-symbols-outlined text-[20px]">play_arrow</span>}
              >
                {isStarting ? 'Đang bắt đầu...' : `Bắt đầu game`}
              </Button3D>
            )}
            
            {room.status === 'PLAYING' && (
              <div className="space-y-unit-sm">
                <Button3D
                  variant="secondary"
                  size="lg"
                  fullWidth
                  onClick={handleEndGame}
                  disabled={isEnding}
                  icon={<span className="material-symbols-outlined text-[20px]">stop</span>}
                >
                  {isEnding ? 'Đang kết thúc...' : 'Kết thúc game'}
                </Button3D>
                
                <button
                  onClick={handleExportResults}
                  className="w-full py-unit-sm px-unit-md rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface font-rubik text-label-md font-bold transition-all flex items-center justify-center gap-unit-xs"
                >
                  <span className="material-symbols-outlined text-[18px]">download</span>
                  Export kết quả (Excel)
                </button>
              </div>
            )}
            
            {(room.status === 'FINISHED') && (
              <button
                onClick={handleExportResults}
                className="w-full py-unit-sm px-unit-md rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface font-rubik text-label-md font-bold transition-all flex items-center justify-center gap-unit-xs"
              >
                <span className="material-symbols-outlined text-[18px]">download</span>
                Export kết quả (Excel)
              </button>
            )}
            
            {room.status === 'WAITING' && room.participantCount === 0 && (
              <p className="text-body-sm text-on-primary-container/70 mt-unit-sm text-center">
                Chờ người chơi tham gia...
              </p>
            )}
          </div>
        )}

        {/* Join form - Show only if not host */}
        {!isHost && (
          <form onSubmit={handleJoinRoom} className="space-y-unit-lg">
            <div>
              <label htmlFor="playerName" className="block font-rubik text-label-lg font-bold text-on-surface mb-unit-sm">
                Tên của bạn
              </label>
              <div className="relative">
                <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-outline text-[20px]">
                  person
                </span>
                <input
                  id="playerName"
                  type="text"
                  required
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  className="w-full pl-12 pr-unit-md py-unit-md bg-surface-container-low hover:border-primary/50 focus:bg-surface-container-lowest focus:border-primary focus:ring-4 focus:ring-primary/20 rounded-xl text-on-surface placeholder:text-outline font-jakarta text-body-md border-2 border-outline-variant/70 outline-none transition-all"
                  placeholder="Nhập tên của bạn"
                  minLength={2}
                  maxLength={50}
                />
              </div>
            </div>

            <Button3D
              variant="primary"
              size="lg"
              fullWidth
              type="submit"
              disabled={isJoining || room?.status === 'FINISHED'}
              icon={<span className="material-symbols-outlined text-[20px]">login</span>}
            >
              {isJoining ? 'Đang tham gia...' : 'Tham gia game'}
            </Button3D>
          </form>
        )}

        {isHost && (
          <div className="text-center font-jakarta text-body-sm text-on-surface-variant mb-unit-md">
            Bạn là host của phòng này
          </div>
        )}

        {/* Back button */}
        <button
          onClick={() => navigate('/')}
          className="w-full mt-unit-md py-unit-sm text-center font-jakarta text-body-sm text-on-surface-variant hover:text-on-surface transition flex items-center justify-center gap-unit-xs"
        >
          <span className="material-symbols-outlined text-[18px]">arrow_back</span>
          Về trang chủ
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