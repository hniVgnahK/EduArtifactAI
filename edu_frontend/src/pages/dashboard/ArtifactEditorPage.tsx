import GameSession from '../../components/game/GameSession';
import type { GamePreview } from '../../types/gameSession';
import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { apiService } from '../../services/api';
import type {
  CrosswordContent,
  CrosswordDraftEntry,
  GameArtifact,
  MatchingPair,
  SpeedQuizQuestion,
} from '../../types';
import QuestionEditor from '../../components/editor/QuestionEditor';
import PairEditor from '../../components/editor/PairEditor';
import CrosswordEditor from '../../components/editor/CrosswordEditor';
import LivePreview from '../../components/editor/LivePreview';
import CreateRoomModal from '../../components/game/CreateRoomModal';

/**
 * ArtifactEditorPage - Human-in-the-Loop Editor.
 * Cho phep giang vien xem, chinh sua, xoa artifact va tao phong choi.
 */
export default function ArtifactEditorPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [artifact, setArtifact] = useState<GameArtifact | null>(null);
  const [title, setTitle] = useState('');
  const [metadata, setMetadata] = useState<Record<string, unknown>>({});
  const [seconds, setSeconds] = useState(15);
  const [playingPreview, setPlayingPreview] = useState<GamePreview | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [questions, setQuestions] = useState<SpeedQuizQuestion[]>([]);
  const [pairs, setPairs] = useState<MatchingPair[]>([]);
  const [crosswordSize, setCrosswordSize] = useState(10);
  const [crosswordEntries, setCrosswordEntries] = useState<CrosswordDraftEntry[]>([]);
  const [crosswordPreview, setCrosswordPreview] = useState<CrosswordContent | null>(null);
  const [crosswordPreviewStale, setCrosswordPreviewStale] = useState(false);
  const [regeneratingCrosswordIndex, setRegeneratingCrosswordIndex] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [showCreateRoomModal, setShowCreateRoomModal] = useState(false);
  const [isCreatingRoom, setIsCreatingRoom] = useState(false);

  useEffect(() => {
    loadArtifact();
  }, [id]);

  const loadArtifact = async () => {
    if (!id) return;
    try {
      setIsLoading(true);
      const response = await apiService.getArtifactById(id);
      const data = response.data;
      const parsed = JSON.parse(data.contentJson);
      setMetadata(parsed);
      setSeconds(data.artifactType === 'SPEED_QUIZ' ? parsed.timePerQuestion || 15 : parsed.time_limit_seconds || (data.artifactType === 'MATCHING_PAIR' ? 60 : 300));

      // AI Service tra ve contentJson nhat quat:
      // - Speed Quiz: {questions: [...]} - co key "questions"
      // - Matching Pair: {pairs: [...]} - co key "pairs"
      let questionsData: SpeedQuizQuestion[] = [];
      let pairsData: MatchingPair[] = [];

      if (data.artifactType === 'SPEED_QUIZ') {
        questionsData = parsed.questions || [];
        setQuestions(questionsData);
        setPairs([]);
        setCrosswordEntries([]);
        setCrosswordPreview(null);
      } else if (data.artifactType === 'MATCHING_PAIR') {
        pairsData = parsed.pairs || [];
        setPairs(pairsData);
        setQuestions([]);
        setCrosswordEntries([]);
        setCrosswordPreview(null);
      } else if (data.artifactType === 'CROSSWORD') {
        const crossword = parsed as CrosswordContent;
        setCrosswordSize(crossword.size);
        setCrosswordEntries(crossword.clues.map(({ answer, clue, source_refs }) => ({ answer, clue, source_refs })));
        setCrosswordPreview(crossword);
        setCrosswordPreviewStale(false);
        setQuestions([]);
        setPairs([]);
      }

      setArtifact(data);
      setTitle(data.title);
    } catch (err) {
      console.error('[DEBUG] loadArtifact error:', err);
      setError(err instanceof Error ? err.message : 'Failed to load artifact');
    } finally {
      setIsLoading(false);
    }
  };

  const buildContentJson = (): string => {
    if (artifact?.artifactType === 'SPEED_QUIZ') {
      return JSON.stringify({ ...metadata, questions, timePerQuestion: seconds });
    }
    if (artifact?.artifactType === 'MATCHING_PAIR') {
      return JSON.stringify({ ...metadata, pairs, time_limit_seconds: seconds });
    }
    if (artifact?.artifactType === 'CROSSWORD') {
      return JSON.stringify({ ...metadata, ...(crosswordPreview ?? { size: crosswordSize, grid: [], clues: [] }), time_limit_seconds: seconds });
    }
    return JSON.stringify({ ...metadata, questions, timePerQuestion: seconds });
  };

  const handleSave = async () => {
    if (!id) return;
    setIsSaving(true);
    setError('');
    setSuccess('');

    try {
      const crosswordDraft = artifact?.artifactType === 'CROSSWORD'
        ? { size: crosswordSize, entries: crosswordEntries }
        : undefined;
      const response = await apiService.updateArtifact(
        id,
        title,
        buildContentJson(),
        crosswordDraft,
      );
      if (artifact?.artifactType === 'CROSSWORD') {
        const rebuilt = JSON.parse(response.data.contentJson) as CrosswordContent;
        setCrosswordPreview(rebuilt);
        setCrosswordEntries(rebuilt.clues.map(({ answer, clue, source_refs }) => ({ answer, clue, source_refs })));
        setCrosswordPreviewStale(false);
      }
      setArtifact(response.data);
      setSuccess('Luu thay doi thanh cong!');
      setHasUnsavedChanges(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Loi khi luu artifact');
    } finally {
      setIsSaving(false);
    }
  };

  const handlePlayPreview = async () => {
    if (!id || !artifact) return;
    setLoadingPreview(true); setError('');
    try {
      const data = await apiService.previewArtifact(id, title, buildContentJson(), artifact.artifactType === 'CROSSWORD' ? { size: crosswordSize, entries: crosswordEntries } : undefined);
      setPlayingPreview({ title, artifactType: artifact.artifactType, source: JSON.parse(data.contentJson) });
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Không thể tạo bản chơi thử'); }
    finally { setLoadingPreview(false); }
  };

  const handleDelete = async () => {
    if (!id || !confirm('Ban co chac chan muon xoa artifact nay?')) return;
    setError('');

    try {
      await apiService.deleteArtifact(id);
      navigate('/artifacts');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Loi khi xoa artifact');
    }
  };

  const handleCreateRoom = async () => {
    if (!id) return;
    if (hasUnsavedChanges) {
      alert('Vui long luu thay doi truoc khi tao phong.');
      return;
    }
    setShowCreateRoomModal(true);
  };

  const handleConfirmCreateRoom = async (maxPlayers: number, timeLimitSeconds: number) => {
    if (!id) return;
    setError('');
    setIsCreatingRoom(true);
    try {
      const response = await apiService.createRoom({ 
        artifactId: id,
        maxPlayers,
        timeLimitSeconds,
      });
      navigate(`/game/${response.data.roomCode}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Loi khi tao phong');
      setShowCreateRoomModal(false);
    } finally {
      setIsCreatingRoom(false);
    }
  };

  // Question handlers
  const handleQuestionChange = (index: number, updated: SpeedQuizQuestion) => {
    setQuestions((prev) => {
      const next = [...prev];
      next[index] = updated;
      return next;
    });
    setHasUnsavedChanges(true);
  };

  const handleQuestionDelete = (index: number) => {
    if (!confirm('Xoa cau hoi nay?')) return;
    setQuestions((prev) => prev.filter((_, i) => i !== index));
    setHasUnsavedChanges(true);
  };

  const handleAddQuestion = () => {
    setQuestions((prev) => [
      ...prev,
      { question: '', options: ['', '', '', ''], answer_index: 0 },
    ]);
    setHasUnsavedChanges(true);
  };

  // Pair handlers
  const handlePairChange = (index: number, updated: MatchingPair) => {
    setPairs((prev) => {
      const next = [...prev];
      next[index] = updated;
      return next;
    });
    setHasUnsavedChanges(true);
  };

  const handlePairDelete = (index: number) => {
    if (!confirm('Xoa cap ghep nay?')) return;
    setPairs((prev) => prev.filter((_, i) => i !== index));
    setHasUnsavedChanges(true);
  };

  const handleAddPair = () => {
    setPairs((prev) => [
      ...prev,
      { id: prev.length + 1, term: '', definition: '' },
    ]);
    setHasUnsavedChanges(true);
  };

  const markCrosswordDraftChanged = () => {
    setHasUnsavedChanges(true);
    setCrosswordPreviewStale(true);
    setSuccess('');
  };

  const handleCrosswordChange = (index: number, updated: CrosswordDraftEntry) => {
    setCrosswordEntries((previous) => {
      const next = [...previous];
      next[index] = updated;
      return next;
    });
    markCrosswordDraftChanged();
  };

  const handleCrosswordDelete = (index: number) => {
    if (!confirm('Xoa clue-answer nay?')) return;
    setCrosswordEntries((previous) => previous.filter((_, currentIndex) => currentIndex !== index));
    markCrosswordDraftChanged();
  };

  const handleAddCrosswordEntry = () => {
    setCrosswordEntries((previous) => [...previous, { answer: '', clue: '' }]);
    markCrosswordDraftChanged();
  };

  const handleCrosswordRegenerate = async (
    index: number,
    options: { questionContext: string; difficulty: string; language: string },
  ) => {
    if (!id) return false;
    setRegeneratingCrosswordIndex(index);
    setError('');
    setSuccess('');
    try {
      const response = await apiService.regenerateQuestion(id, index, {
        ...options,
        draftContentJson: buildContentJson(),
        crossword: { size: crosswordSize, entries: crosswordEntries },
      });
      const preview = JSON.parse(response.data.contentJson) as CrosswordContent;
      setCrosswordPreview(preview);
      setCrosswordEntries(preview.clues.map(({ answer, clue, source_refs }) => ({ answer, clue, source_refs })));
      setCrosswordPreviewStale(false);
      setHasUnsavedChanges(true);
      setSuccess('Da tao lai clue-answer va preview. Hay luu de xac nhan thay doi.');
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Loi khi regenerate Crossword');
      return false;
    } finally {
      setRegeneratingCrosswordIndex(null);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  if (!artifact) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="bg-white rounded-xl shadow-lg p-8 max-w-md w-full text-center">
          <h2 className="text-xl font-semibold text-red-600 mb-4">Khong tim thay Artifact</h2>
          <button onClick={() => navigate('/artifacts')} className="py-2 px-6 bg-primary-600 text-white rounded-lg">
            Quay lai danh sach
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-4">
              <Link to="/artifacts" className="text-gray-600 hover:text-gray-900">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
              </Link>
              <div>
                <h1 className="text-xl font-semibold text-gray-900">Human-in-the-Loop Editor</h1>
                <p className="text-xs text-gray-500">
                  Artifact: {artifact.title} &bull; Type: {artifact.artifactType}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {hasUnsavedChanges && (
                <span className="text-xs text-orange-500 font-medium flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-orange-500 animate-pulse"></span>
                  Chua luu
                </span>
              )}
              <button
                onClick={handleSave}
                disabled={isSaving || !hasUnsavedChanges}
                className="py-2 px-4 bg-primary-600 text-white font-medium rounded-lg hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
              >
                {isSaving ? 'Dang luu...' : 'Luu thay doi'}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Alerts */}
        {error && (
          <div className="mb-6 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg flex items-center gap-2">
            <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            {error}
          </div>
        )}

        {success && (
          <div className="mb-6 bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg flex items-center gap-2">
            <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            {success}
          </div>
        )}

        <div className="grid lg:grid-cols-2 gap-8">
          {/* LEFT - Editor Panel */}
          <div className="space-y-6">
            {/* Title */}
            <div className="bg-white rounded-xl shadow-sm p-6">
              <h2 className="text-lg font-medium text-gray-900 mb-4">Thong tin Artifact</h2>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Tieu de</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => { setTitle(e.target.value); setHasUnsavedChanges(true); }}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                />
              </div>
            </div>

            {/* Questions Editor (Speed Quiz) */}
            {artifact.artifactType === 'SPEED_QUIZ' && (
              <div className="bg-white rounded-xl shadow-sm p-6">
                <div className="flex justify-between items-center mb-4">
                  <h2 className="text-lg font-medium text-gray-900">Cac cau hoi</h2>
                  <button
                    type="button"
                    onClick={handleAddQuestion}
                    className="inline-flex items-center gap-1 text-sm text-primary-600 hover:text-primary-700 font-medium transition"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                    </svg>
                    Them cau hoi
                  </button>
                </div>

                <div className="space-y-3">
                  {questions.length === 0 && (
                    <div className="text-center py-6 text-gray-500">
                      <p>Chua co cau hoi nao.</p>
                      <button
                        type="button"
                        onClick={handleAddQuestion}
                        className="mt-2 text-primary-600 hover:underline text-sm"
                      >
                        Them cau hoi dau tien
                      </button>
                    </div>
                  )}
                  {questions.map((q, index) => (
                    <QuestionEditor
                      key={index}
                      artifactId={id!}
                      artifactType={artifact.artifactType}
                        draftContentJson={buildContentJson()}
                      question={q}
                      questionNumber={index + 1}
                      onChange={(updated) => handleQuestionChange(index, updated)}
                      onDelete={() => handleQuestionDelete(index)}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Pairs Editor (Matching Pair) */}
            {artifact.artifactType === 'MATCHING_PAIR' && (
              <div className="bg-white rounded-xl shadow-sm p-6">
                <div className="flex justify-between items-center mb-4">
                  <h2 className="text-lg font-medium text-gray-900">Cac cap ghep</h2>
                  <button
                    type="button"
                    onClick={handleAddPair}
                    className="inline-flex items-center gap-1 text-sm text-primary-600 hover:text-primary-700 font-medium transition"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                    </svg>
                    Them cap ghep
                  </button>
                </div>

                <div className="space-y-3">
                  {pairs.length === 0 && (
                    <div className="text-center py-6 text-gray-500">
                      <p>Chua co cap ghep nao.</p>
                      <button
                        type="button"
                        onClick={handleAddPair}
                        className="mt-2 text-primary-600 hover:underline text-sm"
                      >
                        Them cap ghep dau tien
                      </button>
                    </div>
                  )}
            {pairs.map((pair, index) => (
              <PairEditor
                key={pair.id ?? index}
                artifactId={id!}
                artifactType={artifact.artifactType}
                        draftContentJson={buildContentJson()}
                pair={pair}
                pairNumber={index + 1}
                onChange={(updated) => handlePairChange(index, updated)}
                onDelete={() => handlePairDelete(index)}
              />
            ))}
                </div>
              </div>
            )}

            {artifact.artifactType === 'CROSSWORD' && (
              <CrosswordEditor
                size={crosswordSize}
                entries={crosswordEntries}
                regeneratingIndex={regeneratingCrosswordIndex}
                onChange={handleCrosswordChange}
                onDelete={handleCrosswordDelete}
                onAdd={handleAddCrosswordEntry}
                onRegenerate={handleCrosswordRegenerate}
              />
            )}

            {/* Actions */}
            <div className="bg-white rounded-xl shadow-sm p-6 flex gap-3">
              <button
                onClick={handleSave}
                disabled={isSaving || !hasUnsavedChanges}
                className="flex-1 py-2.5 px-4 bg-primary-600 text-white font-medium rounded-lg hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
              >
                {isSaving ? 'Dang luu...' : 'Luu tat ca'}
              </button>
              <button
                onClick={handleCreateRoom}
                disabled={hasUnsavedChanges}
                className="flex-1 py-2.5 px-4 bg-secondary-600 text-white font-medium rounded-lg hover:bg-secondary-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
                title={hasUnsavedChanges ? 'Luu thay doi truoc khi tao phong' : ''}
              >
                Tao phong choi
              </button>
              <button
                onClick={handleDelete}
                className="py-2.5 px-4 bg-red-50 text-red-600 font-medium rounded-lg hover:bg-red-100 transition"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M1 7h22M9 7V4a1 1 0 011-1h4a1 1 0 011 1v3" />
                </svg>
              </button>
            </div>
          </div>

          {/* RIGHT - Live Preview */}
          <div className="bg-white rounded-xl shadow-sm p-6 h-fit sticky top-24">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-medium text-gray-900">Live Preview</h2>
              <span className="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded">
                Cap nhat real-time
              </span>
            </div>
            <div className="mb-4 space-y-3">
              <label className="block text-sm font-medium text-on-surface">{artifact.artifactType === 'SPEED_QUIZ' ? 'Giây mỗi câu' : 'Thời lượng game (giây)'}
                <input type="number" min={artifact.artifactType === 'SPEED_QUIZ' ? 5 : 30} max={artifact.artifactType === 'SPEED_QUIZ' ? 120 : 600} value={seconds} onChange={event => { setSeconds(Number(event.target.value)); setHasUnsavedChanges(true); }} className="mt-1 w-full rounded-xl border border-outline-variant p-3" />
              </label>
              <button type="button" disabled={loadingPreview} onClick={() => void handlePlayPreview()} className="w-full rounded-xl bg-primary-container p-3 font-rubik text-on-primary disabled:opacity-50">{loadingPreview ? 'Đang chuẩn bị…' : 'Chạy thử bản nháp'}</button>
              <p className="text-xs text-on-surface-variant">Nguồn tài liệu: {[...new Set([...questions, ...pairs, ...crosswordEntries].flatMap(item => item.source_refs || []))].sort((a,b) => a-b).map(page => artifact?.sourceFormat === 'DOCX' ? `Phần ${page} (Word)` : `trang/slide ${page}`).join(', ') || 'Chưa có tham chiếu (dữ liệu cũ hoặc tự soạn)'}</p>
            </div>
            <LivePreview
              artifactType={artifact.artifactType}
              title={title}
              questions={questions}
              pairs={pairs}
              crossword={crosswordPreview}
              crosswordPreviewStale={crosswordPreviewStale}
            />
          </div>
        </div>
      </main>

      {/* Create Room Modal */}
      {playingPreview && <div className="fixed inset-0 z-50 overflow-y-auto bg-surface"><GameSession key={JSON.stringify(playingPreview)} roomCode="PREVIEW" participantId="preview" playerName="Người tạo trò chơi" onExit={() => setPlayingPreview(null)} preview={playingPreview} /></div>}
      <CreateRoomModal
        isOpen={showCreateRoomModal}
        onClose={() => setShowCreateRoomModal(false)}
        onConfirm={handleConfirmCreateRoom}
        artifactTitle={title}
        estimatedSeconds={artifact.artifactType === 'SPEED_QUIZ' ? questions.length * (seconds + 1.5) : seconds}
        isLoading={isCreatingRoom}
      />
    </div>
  );
}
