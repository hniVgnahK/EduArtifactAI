import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import type { GameArtifactList, GameSessionHistory } from '../../types';
import { apiService } from '../../services/api';

type TabType = 'artifacts' | 'sessions';

export default function ActivityHistorySection() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<TabType>('artifacts');
  const [artifacts, setArtifacts] = useState<GameArtifactList[]>([]);
  const [sessions, setSessions] = useState<GameSessionHistory[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setIsLoading(true);
      const [artifactsRes, sessionsRes] = await Promise.all([
        apiService.getRecentArtifacts(10),
        apiService.getSessionHistory({ page: 0, size: 10 }),
      ]);
      setArtifacts(artifactsRes.data);
      setSessions(sessionsRes.data.content);
    } catch (err: any) {
      setError(err.message || 'Không thể tải lịch sử hoạt động');
    } finally {
      setIsLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('vi-VN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-unit-3xl">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary-600 border-t-transparent"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl bg-red-50 px-unit-lg py-unit-md text-body-md text-red-600">
        {error}
      </div>
    );
  }

  return (
    <div className="rounded-2xl bg-surface-container-lowest p-unit-xl shadow-md">
      <h2 className="font-rubik text-headline-md text-on-surface mb-unit-lg">Lịch sử hoạt động</h2>

      <div className="flex gap-unit-sm mb-unit-lg border-b border-outline-variant">
        <button
          onClick={() => setActiveTab('artifacts')}
          className={`px-unit-md py-unit-sm font-jakarta text-label-lg transition ${
            activeTab === 'artifacts'
              ? 'border-b-2 border-primary text-primary'
              : 'text-on-surface-variant hover:text-on-surface'
          }`}
        >
          Artifact gần đây ({artifacts.length})
        </button>
        <button
          onClick={() => setActiveTab('sessions')}
          className={`px-unit-md py-unit-sm font-jakarta text-label-lg transition ${
            activeTab === 'sessions'
              ? 'border-b-2 border-primary text-primary'
              : 'text-on-surface-variant hover:text-on-surface'
          }`}
        >
          Game sessions gần đây ({sessions.length})
        </button>
      </div>

      {activeTab === 'artifacts' && (
        <div className="space-y-unit-sm">
          {artifacts.length === 0 ? (
            <div className="text-center py-unit-xl text-body-md text-on-surface-variant">
              Chưa có artifact nào
            </div>
          ) : (
            artifacts.map((artifact) => (
              <button
                key={artifact.id}
                onClick={() => navigate(`/artifacts/${artifact.id}`)}
                className="w-full rounded-xl bg-surface-container p-unit-md text-left transition hover:bg-surface-container-high"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <h3 className="font-rubik text-title-md text-on-surface">{artifact.title}</h3>
                    <p className="font-jakarta text-body-sm text-on-surface-variant mt-unit-2xs">
                      {artifact.artifactType === 'SPEED_QUIZ' && 'Speed Quiz'}
                      {artifact.artifactType === 'MATCHING' && 'Matching Game'}
                      {artifact.artifactType === 'CROSSWORD' && 'Crossword'}
                    </p>
                  </div>
                  <span className="font-jakarta text-label-sm text-on-surface-variant">
                    {formatDate(artifact.createdAt)}
                  </span>
                </div>
              </button>
            ))
          )}
        </div>
      )}

      {activeTab === 'sessions' && (
        <div className="space-y-unit-sm">
          {sessions.length === 0 ? (
            <div className="text-center py-unit-xl text-body-md text-on-surface-variant">
              Chưa có game session nào
            </div>
          ) : (
            sessions.map((session) => (
              <div
                key={session.roomCode}
                className="rounded-xl bg-surface-container p-unit-md"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <h3 className="font-rubik text-title-md text-on-surface">{session.artifactTitle}</h3>
                    <div className="flex items-center gap-unit-md mt-unit-2xs">
                      <span className="font-jakarta text-body-sm text-on-surface-variant">
                        Mã phòng: {session.roomCode}
                      </span>
                      <span className="font-jakarta text-body-sm text-on-surface-variant">
                        {session.participantCount} học sinh
                      </span>
                      <span className="font-jakarta text-body-sm text-on-surface-variant">
                        Điểm TB: {session.averageScore.toFixed(1)}
                      </span>
                    </div>
                  </div>
                  <span className="font-jakarta text-label-sm text-on-surface-variant">
                    {formatDate(session.createdAt)}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
