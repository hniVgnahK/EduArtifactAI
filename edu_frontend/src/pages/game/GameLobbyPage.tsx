import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import QRCode from 'qrcode';
import { apiService } from '../../services/api';
import { websocketService } from '../../services/websocket';
import { useAuth } from '../../context/AuthContext';
import Leaderboard from '../../components/game/Leaderboard';
import type { GameRoom, JoinRoomRequest, ParticipantInfo, Leaderboard as LeaderboardType } from '../../types';

const PARTICIPANT_STORAGE_KEY = (roomCode: string) =>
  `eduartifact_participant_${roomCode}`;

interface StoredParticipant {
  participantId: string;
  playerName: string;
}

function getStoredParticipant(roomCode: string): StoredParticipant | null {
  try {
    const raw = localStorage.getItem(PARTICIPANT_STORAGE_KEY(roomCode));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveStoredParticipant(roomCode: string, participant: StoredParticipant) {
  localStorage.setItem(PARTICIPANT_STORAGE_KEY(roomCode), JSON.stringify(participant));
}

function clearStoredParticipant(roomCode: string) {
  localStorage.removeItem(PARTICIPANT_STORAGE_KEY(roomCode));
}

// Format thoi gian gioi han (giay) sang dang "m:ss" de hien thi trong room info card
function formatTimeLimit(seconds?: number): string {
  if (seconds == null) return '-';
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

const ARTIFACT_TYPE_LABELS: Record<string, string> = {
  SPEED_QUIZ: 'Speed Quiz',
  MATCHING_PAIR: 'Matching Pair',
  CROSSWORD: 'Crossword',
};

/**
 * GameLobbyPage - Phong cho truoc khi game bat dau.
 * - Host (giao vien tao phong): thay ma PIN lon, danh sach nguoi choi, nut Bat dau / Dong phong.
 * - Hoc sinh: nhap ten de join, sau do thay man hinh cho + danh sach nguoi choi + nut Roi phong.
 *
 * UI dong bo theo design tokens trong docs/ui_reference/DESIGN.md (font-rubik/font-jakarta,
 * mau primary/secondary/tertiary, Material Symbols) de giu nhat quan voi tai lieu tham khao UI.
 */
export default function GameLobbyPage() {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [room, setRoom] = useState<GameRoom | null>(null);
  const [participants, setParticipants] = useState<ParticipantInfo[]>([]);
  const [storedParticipant, setStoredParticipant] = useState<StoredParticipant | null>(null);
  const [playerName, setPlayerName] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isJoining, setIsJoining] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [leaderboard, setLeaderboard] = useState<LeaderboardType | null>(null);
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string>('');

  const isHost = Boolean(user && room && user.userId === room.hostUserId);

  const loadRoom = useCallback(async () => {
    if (!code) return;
    try {
      const response = await apiService.getRoomByCode(code);
      setRoom(response.data);
      setParticipants(response.data.participants || []);
      return response.data;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Khong tim thay phong choi');
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [code]);

  const loadLeaderboard = useCallback(async () => {
    if (!code) return;
    try {
      const response = await apiService.getLeaderboard(code);
      setLeaderboard(response.data);
    } catch (err) {
      console.error('Failed to load leaderboard:', err);
    }
  }, [code]);

  const generateQRCode = useCallback(async () => {
    if (!code) return;
    try {
      // Dùng VITE_PUBLIC_URL từ .env.local để QR code hoạt động trên mobile
      // Fallback về window.location.origin nếu không có biến môi trường
      const baseUrl = import.meta.env.VITE_PUBLIC_URL || window.location.origin;
      const url = `${baseUrl}/game/join?code=${code}`;
      const dataUrl = await QRCode.toDataURL(url, {
        width: 280,
        margin: 2,
        color: { dark: '#181445', light: '#ffffff' }
      });
      setQrCodeDataUrl(dataUrl);
    } catch (err) {
      console.error('Failed to generate QR code:', err);
    }
  }, [code]);

  // Khoi tao: load room + kiem tra participant da luu (hoc sinh reload trang)
  useEffect(() => {
    if (!code) return;
    setStoredParticipant(getStoredParticipant(code));
    loadRoom();
    generateQRCode();
  }, [code, loadRoom, generateQRCode]);

  // Load leaderboard khi game dang choi (cho host)
  useEffect(() => {
    if (!isHost || !room || room.status !== 'PLAYING') return;
    loadLeaderboard();
    // Refresh leaderboard moi 5s
    const interval = setInterval(loadLeaderboard, 5000);
    return () => clearInterval(interval);
  }, [isHost, room?.status, loadLeaderboard]);

  // Setup WebSocket event listeners - Chi setup MOT LAN khi component mount
  useEffect(() => {
    if (!code) return;

    console.log('[GameLobby] Setting up WebSocket event listeners');

    const handleParticipantJoined = (data: any) => {
      console.log('[GameLobby] participant_joined event received', data);
      if (Array.isArray(data?.participants)) {
        setParticipants(data.participants);
      }
      if (typeof data?.participantCount === 'number') {
        setRoom((prev) => (prev ? { ...prev, participantCount: data.participantCount } : prev));
      }
    };

    const handleGameStarted = (data: any) => {
      console.log('[GameLobby] game_started event received', { data });
      
      // Doc truc tiep tu localStorage thay vi dung closure stale
      const currentStored = getStoredParticipant(code);
      const currentIsHost = isHost;
      
      console.log('[GameLobby] Role check:', { currentIsHost, hasStored: Boolean(currentStored) });
      
      // Chi hoc sinh (khong phai host) moi navigate sang trang choi game
      if (currentIsHost) {
        // Host o lai lobby, cap nhat trang thai phong
        console.log('[GameLobby] Host detected, staying in lobby');
        loadRoom();
        return;
      }
      
      // Hoc sinh: phai da join (co storedParticipant) thi moi duoc vao choi
      if (!currentStored) {
        console.log('[GameLobby] Student without stored participant, cannot navigate');
        return;
      }
      
      console.log('[GameLobby] Student navigating to play page');
      navigate(`/game/${code}/play`);
    };

    const handleScoreUpdate = () => {
      console.log('[GameLobby] score_update event received');
      // Cap nhat leaderboard real-time khi co score update
      loadLeaderboard();
    };

    const handleGameEnded = () => {
      console.log('[GameLobby] game_ended event received');
      setError('Phong choi da duoc dong. Ban khong the tiep tuc tham gia.');
      if (code) clearStoredParticipant(code);
      setRoom((prev) => (prev ? { ...prev, status: 'FINISHED' } : prev));
      // Load leaderboard cuoi cung
      loadLeaderboard();
    };

    websocketService.on('participant_joined', handleParticipantJoined);
    websocketService.on('game_started', handleGameStarted);
    websocketService.on('score_update', handleScoreUpdate);
    websocketService.on('game_ended', handleGameEnded);

    return () => {
      console.log('[GameLobby] Cleaning up WebSocket listeners');
      websocketService.off('participant_joined', handleParticipantJoined);
      websocketService.off('game_started', handleGameStarted);
      websocketService.off('score_update', handleScoreUpdate);
      websocketService.off('game_ended', handleGameEnded);
    };
  }, [code, navigate, loadRoom, loadLeaderboard, isHost]);

  // Connect WebSocket khi room da load va role da xac dinh
  useEffect(() => {
    if (!code || !room) return;
    
    // Host luon connect ngay, hoc sinh chi connect sau khi da join
    const initialParticipant = getStoredParticipant(code);
    const shouldConnect = isHost || Boolean(initialParticipant);
    
    if (!shouldConnect) {
      console.log('[GameLobby] Not connecting WebSocket yet - student has not joined');
      return;
    }

    console.log('[GameLobby] Connecting WebSocket', { 
      code, 
      isHost, 
      hasStoredParticipant: Boolean(initialParticipant),
      wsState: websocketService.getState()
    });
    
    websocketService.connect(code);

    return () => {
      console.log('[GameLobby] Disconnecting WebSocket');
      websocketService.disconnect();
    };
  }, [code, room?.id, isHost, storedParticipant]);

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code || !playerName.trim()) return;

    setIsJoining(true);
    setError('');

    try {
      const request: JoinRoomRequest = { playerName: playerName.trim() };
      const response = await apiService.joinRoom(code, request);
      const joinData = response.data;

      const stored: StoredParticipant = {
        participantId: joinData.participantId,
        playerName: joinData.playerName,
      };
      saveStoredParticipant(code, stored);
      setStoredParticipant(stored);
      
      // Sau khi set storedParticipant, useEffect se tu dong connect WebSocket
      console.log('[GameLobby] Student joined successfully, stored participant:', stored);
      
      await loadRoom();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Khong the tham gia phong');
    } finally {
      setIsJoining(false);
    }
  };

  const handleStartGame = async () => {
    if (!code || !isHost) return;
    setIsStarting(true);
    setError('');
    try {
      await apiService.startGame(code);
      // Giao vien KHONG navigate sang /play, chi o lai lobby de quan sat
      // Game status se duoc cap nhat qua loadRoom() hoac WebSocket
      await loadRoom();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Khong the bat dau game');
    } finally {
      setIsStarting(false);
    }
  };

  const handleEndGame = async () => {
    if (!code || !isHost) return;
    if (!confirm('Ban co chac chan muon ket thuc game? Hoc sinh se khong the choi tiep.')) return;

    setIsClosing(true);
    setError('');
    try {
      await apiService.endGame(code);
      await loadRoom();
      await loadLeaderboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Khong the ket thuc game');
    } finally {
      setIsClosing(false);
    }
  };

  const handleCloseRoom = async () => {
    if (!code || !isHost) return;
    if (!confirm('Ban co chac chan muon dong phong? Hoc sinh se khong the tham gia them.')) return;

    setIsClosing(true);
    setError('');
    try {
      await apiService.endGame(code);
      navigate('/artifacts');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Khong the dong phong');
    } finally {
      setIsClosing(false);
    }
  };

  // Hoc sinh roi phong: chi xoa thong tin da luu cuc bo va dua ve man hinh nhap ten.
  // Khong goi API rieng vi backend chua co endpoint xoa participant (tranh bia dat endpoint khong ton tai).
  // Hoc sinh roi phong: xoa thong tin da luu va dua ve trang nhap ma PIN
  // (khong giu o lai trang lobby hien tai vi ho da chu dong roi phong nay).
  const handleLeaveRoom = () => {
    if (!code) return;
    if (!confirm('Ban co chac chan muon roi phong?')) return;
    clearStoredParticipant(code);
    setStoredParticipant(null);
    setPlayerName('');
    navigate('/');
  };

  const handleExportResults = async () => {
    if (!code || !isHost) return;
    try {
      const token = localStorage.getItem('eduartifact_token');
      if (!token) {
        setError('Can dang nhap de export ket qua');
        return;
      }
      const apiBase = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api';
      const response = await fetch(`${apiBase}/rooms/${code}/export`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Export that bai');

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
      setError(err instanceof Error ? err.message : 'Khong the export ket qua');
    }
  };

  const handleCopyCode = () => {
    if (!code) return;
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-unit-md"></div>
          <p className="font-jakarta text-body-md text-on-surface-variant">Đang tải phòng chơi...</p>
        </div>
      </div>
    );
  }

  if (error && !room) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="bg-surface-container-lowest rounded-3xl shadow-xl p-unit-xl max-w-md w-full text-center">
          <div className="w-16 h-16 bg-error-container rounded-full flex items-center justify-center mx-auto mb-unit-md">
            <span className="material-symbols-outlined text-[32px] text-error">close</span>
          </div>
          <h2 className="font-rubik text-headline-md text-on-surface mb-unit-xs">Không tìm thấy phòng</h2>
          <p className="font-jakarta text-body-md text-on-surface-variant mb-unit-lg">{error}</p>
          <button
            onClick={() => navigate('/')}
            className="px-unit-lg py-unit-sm bg-primary-container text-on-primary rounded-xl font-rubik text-label-lg shadow-[0_4px_0_#5a00c6] hover:-translate-y-0.5 active:translate-y-1 active:shadow-none transition-all"
          >
            Về trang chủ
          </button>
        </div>
      </div>
    );
  }

  if (!room) return null;

  const roomFinished = room.status === 'FINISHED';
  const roomPlaying = room.status === 'PLAYING';
  const hasJoined = Boolean(storedParticipant);

  // Man hinh nhap ten - chi hien thi cho hoc sinh chua join va khong phai host
  if (!isHost && !hasJoined) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="bg-surface-container-lowest rounded-3xl shadow-xl p-unit-xl max-w-md w-full">
          <div className="flex items-center justify-center mb-unit-lg">
            <div className="w-16 h-16 bg-primary-container rounded-2xl flex items-center justify-center shadow-[0_4px_0_#5a00c6]">
              <span className="material-symbols-outlined text-[32px] text-on-primary">stadia_controller</span>
            </div>
          </div>
          <h2 className="font-rubik text-headline-md text-on-surface text-center mb-unit-xs">
            Tham gia phòng chơi
          </h2>
          <p className="text-center font-jakarta text-body-md text-on-surface-variant mb-unit-lg">{room.artifactTitle}</p>

          {error && (
            <div className="bg-error-container text-on-error-container px-unit-md py-unit-sm rounded-xl mb-unit-md font-jakarta text-body-sm">
              {error}
            </div>
          )}

          {roomFinished ? (
            <div className="bg-surface-container text-on-surface-variant px-unit-md py-unit-md rounded-xl text-center font-jakarta text-body-md">
              Phòng chơi này đã kết thúc. Không thể tham gia thêm.
            </div>
          ) : roomPlaying ? (
            <div className="bg-surface-container text-on-surface-variant px-unit-md py-unit-md rounded-xl text-center font-jakarta text-body-md">
              Game đã diễn ra, không thể gia nhập.
            </div>
          ) : (
            <form onSubmit={handleJoinRoom} className="space-y-unit-md">
              <div>
                <label htmlFor="playerName" className="block font-rubik text-label-lg text-on-surface mb-unit-xs">
                  Tên của bạn
                </label>
                <input
                  id="playerName"
                  type="text"
                  required
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  placeholder="Nhập tên của bạn"
                  minLength={2}
                  maxLength={50}
                  autoFocus
                  className="w-full px-unit-md py-unit-sm border-2 border-outline-variant rounded-xl focus:border-primary focus:ring-4 focus:ring-primary/20 outline-none transition-all font-jakarta text-body-md text-on-surface placeholder:text-on-surface-variant"
                />
              </div>
              <button
                type="submit"
                disabled={isJoining}
                className="w-full py-unit-md bg-primary-container text-on-primary rounded-xl font-rubik text-label-lg shadow-[0_4px_0_#5a00c6] hover:-translate-y-0.5 hover:shadow-[0_5px_0_#5a00c6] active:translate-y-1 active:shadow-none disabled:opacity-50 disabled:cursor-not-allowed disabled:translate-y-0 disabled:shadow-none transition-all"
              >
                {isJoining ? 'Đang tham gia...' : 'Tham gia'}
              </button>
            </form>
          )}

          <button
            onClick={() => navigate('/')}
            className="w-full mt-unit-md py-unit-xs text-center font-jakarta text-body-sm text-on-surface-variant hover:text-on-surface transition"
          >
            Về trang chủ
          </button>
        </div>
      </div>
    );
  }

  // Man hinh chinh: Host (quan ly phong) hoac Hoc sinh da join (cho game bat dau)
  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="bg-surface-container-lowest shadow-sm border-b border-outline-variant">
        <div className="max-w-5xl mx-auto px-unit-lg py-unit-md flex justify-between items-center">
          <div className="flex items-center gap-unit-sm">
            <div className="w-10 h-10 bg-primary-container rounded-xl flex items-center justify-center shadow-[0_3px_0_#5a00c6]">
              <span className="material-symbols-outlined text-[22px] text-on-primary">stadia_controller</span>
            </div>
            <span className="font-rubik text-headline-sm text-on-surface">EduArtifact</span>
          </div>
          <div className="flex items-center gap-unit-sm">
            {!isHost && hasJoined && !roomFinished && (
              <button
                onClick={handleLeaveRoom}
                className="px-unit-md py-unit-xs bg-surface-container text-on-surface-variant rounded-xl font-rubik text-label-md hover:bg-surface-container-high transition-colors flex items-center gap-unit-2xs"
              >
                <span className="material-symbols-outlined text-[18px]">logout</span>
                Rời phòng
              </button>
            )}
            {isHost && !roomFinished && (
              <button
                onClick={handleCloseRoom}
                disabled={isClosing}
                className="px-unit-md py-unit-xs bg-error-container text-on-error-container rounded-xl font-rubik text-label-md hover:opacity-90 transition-colors disabled:opacity-50 flex items-center gap-unit-2xs"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
                {isClosing ? 'Đang đóng...' : 'Đóng phòng'}
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-unit-lg py-unit-xl">
        {error && (
          <div className="bg-error-container text-on-error-container px-unit-md py-unit-sm rounded-xl mb-unit-lg font-jakarta text-body-sm">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-unit-lg">
          {/* LEFT: PIN + Room info + Controls */}
          <div className="lg:col-span-2 space-y-unit-lg">
            {/* PIN Display + QR Code */}
            <div className="bg-surface-container-lowest rounded-3xl shadow-lg p-unit-xl">
              <h3 className="font-rubik text-label-md text-on-surface-variant uppercase tracking-wider mb-unit-sm text-center">
                Mã phòng chơi
              </h3>
              <div className="flex flex-col md:flex-row gap-unit-lg items-center justify-center">
                {/* PIN Code */}
                <div className="flex-1 w-full text-center">
                  <div className="bg-primary-container rounded-2xl p-unit-xl mb-unit-md">
                    <div className="font-rubik text-headline-lg md:text-headline-xl text-on-primary tracking-wide md:tracking-widest">
                      {room.roomCode}
                    </div>
                  </div>
                  <button
                    onClick={handleCopyCode}
                    className="inline-flex items-center gap-unit-xs px-unit-lg py-unit-sm bg-surface-container text-on-surface rounded-xl font-rubik text-label-lg hover:bg-surface-container-high transition-colors"
                  >
                    <span className="material-symbols-outlined text-[20px]">
                      {copied ? 'check' : 'content_copy'}
                    </span>
                    {copied ? 'Đã sao chép!' : 'Sao chép mã'}
                  </button>
                </div>
                
                {/* QR Code */}
                {qrCodeDataUrl && (
                  <div className="bg-white p-unit-md rounded-2xl shadow-md">
                    <img 
                      src={qrCodeDataUrl} 
                      alt="QR code tham gia phòng" 
                      className="w-60 h-60 md:w-70 md:h-70"
                    />
                    <p className="text-center mt-unit-sm font-jakarta text-body-sm text-gray-600">
                      Quét để tham gia
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Game Info */}
            <div className="bg-surface-container-lowest rounded-3xl shadow-lg p-unit-lg">
              <h3 className="font-rubik text-headline-sm text-on-surface mb-unit-md">{room.artifactTitle}</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-unit-sm sm:gap-unit-md">
                <div className="bg-primary-fixed rounded-xl p-unit-md">
                  <div className="flex items-center gap-unit-xs text-on-primary-fixed-variant mb-unit-2xs">
                    <span className="material-symbols-outlined text-[20px]">group</span>
                    <span className="font-label-sm text-label-sm">Người chơi tối đa</span>
                  </div>
                  <p className="font-rubik text-headline-sm text-on-surface">{room.maxPlayers ?? 30}</p>
                </div>
                <div className="bg-secondary-fixed rounded-xl p-unit-md">
                  <div className="flex items-center gap-unit-xs text-on-secondary-fixed-variant mb-unit-2xs">
                    <span className="material-symbols-outlined text-[20px]">timer</span>
                    <span className="font-label-sm text-label-sm">Thời gian chơi</span>
                  </div>
                  <p className="font-rubik text-headline-sm text-on-surface">{formatTimeLimit(room.timeLimitSeconds)}</p>
                </div>
                <div className="bg-tertiary-fixed rounded-xl p-unit-md">
                  <div className="flex items-center gap-unit-xs text-on-tertiary-fixed-variant mb-unit-2xs">
                    <span className="material-symbols-outlined text-[20px]">sports_esports</span>
                    <span className="font-label-sm text-label-sm">Loại game</span>
                  </div>
                  <p className="font-rubik text-headline-sm text-on-surface">
                    {ARTIFACT_TYPE_LABELS[room.artifactType] || room.artifactType}
                  </p>
                </div>
              </div>
            </div>

            {/* Host controls */}
            {isHost && room.status === 'WAITING' && (
              <button
                onClick={handleStartGame}
                disabled={isStarting || participants.length === 0}
                className="w-full py-unit-lg rounded-2xl font-rubik text-headline-sm shadow-[0_6px_0_#8c0053] hover:-translate-y-0.5 hover:shadow-[0_7px_0_#8c0053] active:translate-y-1 active:shadow-none disabled:opacity-50 disabled:cursor-not-allowed disabled:translate-y-0 disabled:shadow-none transition-all flex items-center justify-center gap-unit-sm"
                style={{ backgroundColor: '#b4136d', color: '#ffffff' }}
              >
                <span className="material-symbols-outlined text-[28px]">rocket_launch</span>
                {isStarting ? 'Đang bắt đầu...' : `Bắt đầu game (${participants.length})`}
              </button>
            )}

            {isHost && room.status === 'WAITING' && participants.length === 0 && (
              <p className="text-center font-jakarta text-body-sm text-on-surface-variant">
                Cần có ít nhất 1 người chơi để bắt đầu game.
              </p>
            )}

            {/* Host: Game dang choi - hien thi nut Ket thuc game */}
            {isHost && room.status === 'PLAYING' && (
              <div className="space-y-unit-md">
                <div className="bg-tertiary-fixed rounded-2xl p-unit-lg text-center">
                  <div className="flex items-center justify-center gap-unit-sm mb-unit-xs">
                    <span className="material-symbols-outlined text-[24px] text-tertiary animate-pulse">play_circle</span>
                    <span className="font-rubik text-headline-sm text-on-surface">Game đang diễn ra</span>
                  </div>
                  <p className="font-jakarta text-body-sm text-on-surface-variant">
                    Học sinh đang chơi. Bảng xếp hạng cập nhật real-time bên dưới.
                  </p>
                </div>
                <button
                  onClick={handleEndGame}
                  disabled={isClosing}
                  className="w-full py-unit-md px-unit-lg bg-error-container text-on-error-container rounded-xl font-rubik text-label-lg hover:opacity-90 transition-colors disabled:opacity-50 flex items-center justify-center gap-unit-xs"
                >
                  <span className="material-symbols-outlined text-[20px]">stop_circle</span>
                  {isClosing ? 'Đang kết thúc...' : 'Kết thúc game'}
                </button>
              </div>
            )}

            {isHost && (room.status === 'PLAYING' || roomFinished) && (
              <button
                onClick={handleExportResults}
                className="w-full py-unit-sm px-unit-md bg-surface-container-lowest border-2 border-outline-variant text-on-surface rounded-xl font-rubik text-label-lg hover:bg-surface-container transition-colors flex items-center justify-center gap-unit-xs"
              >
                <span className="material-symbols-outlined text-[20px]">download</span>
                Export kết quả (Excel)
              </button>
            )}
          </div>

          {/* RIGHT: Participants List */}
          <div className="bg-surface-container-lowest rounded-3xl shadow-lg p-unit-lg h-fit">
            <div className="flex items-center justify-between mb-unit-md">
              <h3 className="font-rubik text-headline-sm text-on-surface flex items-center gap-unit-xs">
                <span className="material-symbols-outlined text-[24px] text-primary">groups</span>
                Người chơi
              </h3>
              <span className="bg-primary-fixed text-on-primary-fixed px-unit-sm py-unit-2xs rounded-full font-rubik text-label-md">
                {participants.length}
              </span>
            </div>

            {participants.length === 0 ? (
              <div className="text-center py-unit-2xl">
                <div className="w-16 h-16 bg-surface-container rounded-full flex items-center justify-center mx-auto mb-unit-md">
                  <span className="material-symbols-outlined text-[32px] text-on-surface-variant">groups</span>
                </div>
                <p className="font-jakarta text-body-md text-on-surface-variant">Đang chờ người chơi tham gia...</p>
              </div>
            ) : (
              <div className="space-y-unit-xs max-h-[500px] overflow-y-auto">
                {participants.map((participant, index) => {
                  const isMe = storedParticipant?.participantId === participant.id;
                  return (
                    <div
                      key={participant.id}
                      className={`flex items-center gap-unit-sm p-unit-sm rounded-xl ${
                        isMe ? 'bg-primary-fixed' : 'bg-surface-container-low'
                      }`}
                    >
                      <div className="w-9 h-9 bg-primary-container rounded-full flex items-center justify-center text-on-primary font-rubik text-label-md shrink-0">
                        {index + 1}
                      </div>
                      <span className="flex-1 truncate font-jakarta text-body-md text-on-surface font-semibold">
                        {participant.playerName}
                      </span>
                      {isMe && (
                        <span className="bg-primary text-on-primary text-xs font-rubik font-bold px-unit-xs py-unit-2xs rounded-full shrink-0">
                          Bạn
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Waiting message cho hoc sinh */}
        {!isHost && hasJoined && room.status === 'WAITING' && (
          <div className="mt-unit-lg bg-primary-fixed rounded-3xl p-unit-lg text-center">
            <div className="flex justify-center gap-unit-2xs mb-unit-md">
              <div className="w-3 h-3 bg-primary rounded-full animate-bounce" style={{ animationDelay: '0s' }}></div>
              <div className="w-3 h-3 bg-primary rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
              <div className="w-3 h-3 bg-primary rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
            </div>
            <p className="font-rubik text-headline-sm text-on-surface">
              Đang chờ giáo viên bắt đầu trò chơi...
            </p>
          </div>
        )}

        {/* Leaderboard real-time cho host khi game dang choi hoac ket thuc */}
        {isHost && (room.status === 'PLAYING' || roomFinished) && leaderboard && (
          <div className="mt-unit-lg">
            <Leaderboard leaderboard={leaderboard} />
          </div>
        )}

        {roomFinished && !isHost && (
          <div className="mt-unit-lg bg-surface-container rounded-3xl p-unit-lg text-center">
            <p className="font-rubik text-headline-sm text-on-surface-variant">Phòng chơi đã kết thúc.</p>
          </div>
        )}
      </main>
    </div>
  );
}
