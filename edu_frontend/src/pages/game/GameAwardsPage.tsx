import { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { apiService } from '../../services/api';
import type { GameRoom, Leaderboard } from '../../types';

type Awards = { room: GameRoom; leaderboard: Leaderboard } | 'unavailable';
const medals = ['🥇', '🥈', '🥉'];

export default function GameAwardsPage() {
  const { code = '' } = useParams<{ code: string }>();
  const { user } = useAuth();
  const [result, setResult] = useState<Awards | null>(null);
  const [error, setError] = useState('');
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadAwards() {
      try {
        const { data: room } = await apiService.getRoomByCode(code);
        if (!active) return;
        if (room.hostUserId !== user?.userId || room.status !== 'FINISHED') {
          setResult('unavailable');
          return;
        }
        const { data: leaderboard } = await apiService.getLeaderboard(code);
        if (active) setResult({ room, leaderboard });
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Không tải được kết quả.');
      }
    }
    void loadAwards();
    return () => { active = false; };
  }, [code, user?.userId]);

  useEffect(() => {
    const handleChange = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', handleChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleChange);
      if (document.fullscreenElement?.id === 'awards') void document.exitFullscreen().catch(() => {});
    };
  }, []);

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.getElementById('awards')?.requestFullscreen();
    } catch {
      setError('Trình duyệt chưa mở được chế độ toàn màn hình.');
    }
  }

  if (result === 'unavailable') return <Navigate to={`/game/${code}`} replace />;
  const podium = result?.leaderboard.rankings.filter(player => player.score > 0).slice(0, 3) ?? [];

  return <main id="awards" className="min-h-screen overflow-auto bg-surface p-6 text-on-surface md:p-12">
    <nav className="mx-auto flex max-w-6xl flex-wrap justify-between gap-4">
      <Link className="rounded-xl border border-outline-variant px-4 py-2" to={`/game/${code}`}>Quay lại sảnh</Link>
      {document.fullscreenEnabled && <button type="button" className="rounded-xl border border-outline-variant px-4 py-2"
        onClick={() => void toggleFullscreen()}>{fullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}</button>}
    </nav>
    <section className="mx-auto max-w-6xl pt-12 text-center">
      <h1 className="font-rubik text-4xl font-bold md:text-6xl">Vinh danh</h1>
      {error && <p role="alert" className="mt-4 text-error">{error}</p>}
      {result ? <>
        <p className="mt-4 text-xl text-on-surface-variant">{result.room.artifactTitle}</p>
        {podium.length > 0 ? <ol className="mx-auto mt-10 flex flex-wrap justify-center gap-5">
          {podium.map((player, index) =>
            <li key={player.id} className="w-full max-w-sm rounded-3xl bg-primary-fixed p-8 text-on-primary-fixed motion-safe:transition-transform motion-safe:hover:-translate-y-1 md:max-w-xs">
              <span aria-hidden="true" className="text-6xl">{medals[index]}</span>
              <p className="mt-4 text-lg">Hạng {player.rank ?? index + 1}</p>
              <h2 className="mt-2 break-words font-rubik text-3xl font-semibold">{player.playerName}</h2>
              <p className="mt-2 text-xl">{player.score} điểm</p>
            </li>
          )}
        </ol> : <p className="mt-10 text-xl">Chưa có điểm để vinh danh.</p>}
      </> : !error && <p role="status" className="mt-8">Đang tải kết quả…</p>}
    </section>
  </main>;
}
