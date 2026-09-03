import { useParams, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { apiService } from '../../services/api';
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
 * - Kiem tra participant da join lobby chua
 * - Kiem tra room status = PLAYING
 * - Dispatch theo artifactType (SPEED_QUIZ, MATCHING_PAIR, ...)
 */
export default function GamePlayPage() {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const [room, setRoom] = useState<GameRoom | null>(null);
  const [participant, setParticipant] = useState<StoredParticipant | null>(null);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!code) return;
    initialize();
  }, [code]);

  const initialize = async () => {
    if (!code) return;

    const stored = getStoredParticipant(code);
    if (!stored) {
      setError('Ban can tham gia phong truoc khi choi. Vui long quay lai lobby.');
      setIsLoading(false);
      return;
    }

    try {
      const response = await apiService.getRoomByCode(code);
      const roomData = response.data;
      setRoom(roomData);
      setParticipant(stored);

      if (roomData.status !== 'PLAYING') {
        setError('Game chua bat dau. Vui long doi trong lobby.');
        setIsLoading(false);
        return;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Khong the tai thong tin phong');
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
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