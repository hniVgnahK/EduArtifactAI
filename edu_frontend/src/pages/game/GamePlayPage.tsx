import { useParams, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { apiService } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { clearParticipant, getParticipant } from '../../utils/participantSession';
import type { JoinRoomResponse } from '../../types';
import GameSession from '../../components/game/GameSession';

export default function GamePlayPage() {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const { user, isLoading } = useAuth();
  const [participant, setParticipant] = useState<JoinRoomResponse | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!code || isLoading) return;
    let active = true;
    const initialize = async () => {
      try {
        const response = await apiService.getRoomByCode(code);
        if (!active) return;
        if (user?.userId === response.data.hostUserId) { navigate(`/game/${code}`, { replace: true }); return; }
        const saved = getParticipant(code);
        if (!saved) throw new Error('Bạn cần tham gia phòng trước khi chơi.');
        if (response.data.status === 'WAITING') { navigate(`/game/${code}`, { replace: true }); return; }
        setParticipant(saved);
      } catch (reason) { if (active) setError(reason instanceof Error ? reason.message : 'Không tải được phòng'); }
    };
    void initialize();
    return () => { active = false; };
  }, [code, isLoading, user?.userId, navigate]);
  if (error) return <div className="min-h-screen bg-surface p-8 text-on-surface"><p role="alert">{error}</p><button className="mt-4 text-primary underline" onClick={() => navigate(`/game/${code}`)}>Quay lại phòng</button></div>;
  if (!participant || !code) return <p role="status" className="p-8">Đang tải trò chơi…</p>;

  const leaveGame = () => {
    clearParticipant(code);
    navigate('/', { replace: true, state: { showPin: true } });
  };

  return <GameSession roomCode={code} participantId={participant.participantId} playerName={participant.playerName} onExit={leaveGame} />;
}
