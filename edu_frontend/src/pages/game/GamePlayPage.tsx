import { useParams, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { apiService } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import SpeedQuizGame from '../../components/game/SpeedQuizGame';
import MatchingGame from '../../components/game/MatchingGame';
import CrosswordGame from '../../components/game/CrosswordGame';
import type { GameRoom } from '../../types';

interface StoredParticipant {
  participantId: string;
  playerName: string;
}

function getStoredParticipant(roomCode: string): StoredParticipant | null {
  try {
    const raw = localStorage.getItem(`eduartifact_participant_${roomCode}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/**
 * GamePlayPage - Dispatcher:
 * - Kiem tra participant da join lobby chua (hoc sinh) HOAC la host (giao vien)
 * - Kiem tra room status = PLAYING
 * - Dispatch theo artifactType (SPEED_QUIZ, MATCHING_PAIR, ...)
 */
export default function GamePlayPage() {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const { user, isLoading: isAuthLoading } = useAuth();
  const [room, setRoom] = useState<GameRoom | null>(null);
  const [participant, setParticipant] = useState<StoredParticipant | null>(null);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!code) return;
    // Cho AuthContext doc xong token/user tu localStorage truoc khi kiem tra host,
    // tranh race condition (effect cua AuthProvider chay sau effect cua component con)
    // khien host bi nhan nham thanh khach chua join lobby.
    if (isAuthLoading) return;
    initialize();
  }, [code, isAuthLoading, user]);

  const initialize = async () => {
    if (!code) return;

    try {
      const response = await apiService.getRoomByCode(code);
      const roomData = response.data;
      setRoom(roomData);

      // Kiem tra host: neu la host thi khong can participant stored
      const userIsHost = Boolean(user && user.userId === roomData.hostUserId);
      console.log('[GamePlayPage] Host check:', {
        currentUserId: user?.userId,
        roomHostUserId: roomData.hostUserId,
        isHost: userIsHost,
        roomStatus: roomData.status,
      });

      if (!userIsHost) {
        // Hoc sinh: phai co participant stored
        const stored = getStoredParticipant(code);
        if (!stored) {
          console.log('[GamePlayPage] Student without stored participant, blocking access');
          setError('Ban can tham gia phong truoc khi choi. Vui long quay lai lobby.');
          setIsLoading(false);
          return;
        }
        console.log('[GamePlayPage] Student with stored participant:', stored);
        setParticipant(stored);
      } else {
        // Host: KHONG duoc vao choi game, chi quan sat tu lobby
        console.log('[GamePlayPage] Host tried to access play page, redirecting to lobby');
        setError('Giao vien chi quan sat game tu lobby, khong duoc tham gia choi.');
        setIsLoading(false);
        return;
      }

      if (roomData.status !== 'PLAYING') {
        console.log('[GamePlayPage] Room not playing yet, status:', roomData.status);
        setError('Game chua bat dau. Vui long doi trong lobby.');
        setIsLoading(false);
        return;
      }
      
      console.log('[GamePlayPage] All checks passed, loading game...');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Khong the tai thong tin phong');
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading || isAuthLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary-50 to-secondary-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-primary-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Dang tai game...</p>
        </div>
      </div>
    );
  }

  if (error || !room || !participant) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary-50 to-secondary-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-xl shadow-lg p-8 max-w-md w-full text-center">
          <h2 className="text-xl font-semibold text-red-600 mb-4">Khong the choi</h2>
          <p className="text-gray-600 mb-6">{error || 'Khong tim thay thong tin phong'}</p>
          <button
            onClick={() => navigate(`/game/${code}`)}
            className="py-2 px-6 bg-primary-600 text-white font-medium rounded-lg hover:bg-primary-700 transition"
          >
            Quay lai lobby
          </button>
        </div>
      </div>
    );
  }

  // Dispatch theo artifactType
  const handleExit = () => {
    navigate('/');
  };

  if (room.artifactType === 'SPEED_QUIZ') {
    return (
      <SpeedQuizGame
        roomCode={code!}
        participantId={participant.participantId}
        playerName={participant.playerName}
        onExit={handleExit}
      />
    );
  }

  if (room.artifactType === 'MATCHING_PAIR') {
    return (
      <MatchingGame
        roomCode={code!}
        participantId={participant.participantId}
        playerName={participant.playerName}
        onExit={handleExit}
      />
    );
  }

  if (room.artifactType === 'CROSSWORD') {
    return (
      <CrosswordGame
        roomCode={code!}
        participantId={participant.participantId}
        playerName={participant.playerName}
        onExit={handleExit}
      />
    );
  }

  // Unsupported artifact type
  return (
    <div className="min-h-screen bg-gray-900 flex items-center justify-center p-4">
      <div className="text-center text-white max-w-md">
        <h1 className="text-4xl font-bold mb-4">Unsupported Game</h1>
        <p className="text-xl mb-2">Artifact type: <span className="font-mono">{room.artifactType}</span></p>
        <p className="text-gray-400 mb-8">
          Loai game nay khong duoc ho tro.
        </p>
        <button
          onClick={handleExit}
          className="py-3 px-6 bg-primary-600 text-white font-medium rounded-lg hover:bg-primary-700 transition"
        >
          Thoat
        </button>
      </div>
    </div>
  );
}