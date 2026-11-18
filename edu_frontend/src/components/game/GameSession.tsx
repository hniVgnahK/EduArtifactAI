import Timer from './Timer';
import { newSubmissionId } from '../../utils/submissionId';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { GamePreview, PlayerState, SubmitAnswer } from '../../types/gameSession';
import type { Leaderboard as LeaderboardData } from '../../types';
import { apiService, ApiError } from '../../services/api';
import { websocketService } from '../../services/websocket';
import { getParticipant } from '../../utils/participantSession';
import { PreviewGame } from '../../utils/previewGame';
import GameBoards from './GameBoards';
import Leaderboard from './Leaderboard';

export interface GameSessionProps { roomCode: string; participantId: string; playerName: string; onExit: () => void; preview?: GamePreview }

/** Both real play and local preview render the same interactive game boards. */
export default function GameSession({ roomCode, participantId, playerName, onExit, preview }: GameSessionProps) {
  const [state, setState] = useState<PlayerState | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [fatal, setFatal] = useState(false);
  const [pending, setPending] = useState<SubmitAnswer | null>(null);
  const [draftStatus, setDraftStatus] = useState('');
  const [cells, setCells] = useState<Record<string, string>>({});
  const [leaderboard, setLeaderboard] = useState<LeaderboardData | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const inFlight = useRef(false);
  const pendingRef = useRef<SubmitAnswer | null>(null);
  const [engine] = useState(() => preview ? new PreviewGame(preview) : null);
  const initializedCells = useRef(false);
  const draftTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const draftQueue = useRef<Promise<unknown>>(Promise.resolve());
  const alive = useRef(true);
  const [offset, setOffset] = useState(0);
  const token = getParticipant(roomCode)?.participantToken || '';

  const accept = useCallback((value: PlayerState) => {
    if (!alive.current) return;
    setOffset(Date.parse(value.serverNow) - Date.now());
    setState(value);
    if (!initializedCells.current && value.progress.cells) { initializedCells.current = true; setCells(value.progress.cells); }
  }, []);

  const refresh = useCallback(async () => {
    if (inFlight.current || pendingRef.current) return;
    try {
      const value = engine ? engine.read() : await apiService.getPlayerState(participantId, token);
      accept(value); setError('');
    } catch (reason) { if (alive.current) { setError(reason instanceof Error ? reason.message : 'Không thể kết nối server'); if (reason instanceof ApiError && [401,403,404].includes(reason.status)) setFatal(true); } }
  }, [participantId, token, accept, engine]);

  useEffect(() => {
    alive.current = true; void Promise.resolve().then(refresh);
    const poll = setInterval(() => void refresh(), 1000);
    const tick = setInterval(() => setNow(Date.now()), 200);
    if (!preview) {
      websocketService.on('subscribed', refresh); websocketService.on('game_ended', refresh);
      websocketService.connect(roomCode);
    }
    return () => { alive.current = false; clearInterval(poll); clearInterval(tick); if (draftTimer.current) clearTimeout(draftTimer.current); if (!preview) { websocketService.off('subscribed', refresh); websocketService.off('game_ended', refresh); websocketService.disconnect(); } };
  }, [refresh, preview, roomCode]);

  useEffect(() => {
    if (preview || !state?.completed) return;
    const load = async () => { try { const response = await apiService.getLeaderboard(roomCode); if (alive.current) setLeaderboard(response.data); } catch { /* Game state remains available while leaderboard reconnects. */ } };
    void load(); const timer = setInterval(load, 3000); return () => clearInterval(timer);
  }, [state?.completed, roomCode, preview]);

  const submit = async (choice: Omit<SubmitAnswer, 'submissionId'>) => {
    if (!state || inFlight.current) return;
    const request = pendingRef.current || { ...choice, questionIndex: state.currentIndex, submissionId: newSubmissionId() };
    pendingRef.current = request; setPending(request); inFlight.current = true; setBusy(true); setError('');
    try {
      if (draftTimer.current) clearTimeout(draftTimer.current);
      await draftQueue.current;
      if (engine) { engine.answer(request); accept(engine.read()); }
      else accept(await apiService.submitAnswer(participantId, token, request));
      pendingRef.current = null; setPending(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Chưa nhận được xác nhận. Hãy gửi lại cùng câu trả lời.');
      if (reason instanceof ApiError && reason.status >= 400 && reason.status < 500) {
        pendingRef.current = null; setPending(null);
        if ([401,403,404].includes(reason.status)) setFatal(true);
        else try { accept(await apiService.getPlayerState(participantId, token)); } catch { /* Retain the last acknowledged state while reconnecting. */ }
      }
    }
    finally { inFlight.current = false; setBusy(false); }
  };

  const updateCells = (value: Record<string, string>) => {
    setCells(value);
    if (engine) { engine.save(value); return; }
    if (draftTimer.current) clearTimeout(draftTimer.current);
    setDraftStatus('Đang lưu nháp…');
    draftTimer.current = setTimeout(() => {
      draftQueue.current = draftQueue.current.catch(() => undefined).then(() => apiService.saveCrosswordDraft(participantId, token, value)).then(() => { if (alive.current) setDraftStatus('Đã lưu nháp'); }).catch(() => { if (alive.current) setDraftStatus('Chưa lưu được nháp. Vui lòng kiểm tra kết nối.'); });
    }, 300);
  };

  if (!state) return <div className="rounded-2xl bg-surface-container-lowest p-6" role="status">{error || 'Đang tải trò chơi…'}{error && <button onClick={() => void refresh()} className="ml-3 text-primary underline">Thử lại</button>}</div>;
  const duration = state.content.timePerQuestion || state.content.durationSeconds || 300;
  const seconds = state.deadline ? Math.max(0, Math.min(duration, Math.ceil((Date.parse(state.deadline) - now - offset) / 1000))) : 0;
  const disabled = fatal || busy || !!pending || seconds <= 0 || state.roomStatus !== 'PLAYING';
  const finished = state.completed || state.roomStatus === 'FINISHED';
  return <div className={`${preview ? '' : 'min-h-screen'} bg-surface px-3 py-6 text-on-surface sm:px-6`}>
    <div className="mx-auto max-w-5xl space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div><p className="text-sm text-on-surface-variant">{preview ? 'Chơi thử · không ghi kết quả' : playerName}</p><h1 className="break-words font-rubik text-headline-md">{state.title}</h1></div>
        <div className="flex items-center gap-3 font-rubik" aria-live="polite"><span className="rounded-full bg-primary-fixed px-4 py-2">{state.score} điểm</span><span className="rounded-full bg-secondary-fixed px-4 py-2">{state.streak} streak</span>{!state.completed && <Timer durationSeconds={duration} timeLeft={seconds} />}</div>
      </header>
      {error && <div role="alert" className="rounded-xl bg-error-container p-4 text-error">{error}{pending && <button disabled={busy} onClick={() => void submit(pending)} className="ml-3 font-bold underline">Gửi lại câu trả lời</button>}</div>}
      {state.lastCorrect !== null && !error && <p aria-live="polite" className={state.lastCorrect ? 'font-bold text-tertiary' : 'font-bold text-error'}>{state.lastCorrect ? 'Chính xác!' : 'Chưa chính xác'}</p>}
      {finished ? <section className="rounded-3xl bg-surface-container-lowest p-6 text-center"><h2 className="mb-3 font-rubik text-headline-md">Đã hoàn thành</h2><p className="mb-5">Kết quả: {state.score} điểm</p>{leaderboard && <Leaderboard leaderboard={leaderboard} currentParticipantName={playerName} currentParticipantId={participantId} />}</section> : <div className="rounded-3xl bg-surface-container-lowest p-4 sm:p-6">
        <p className="mb-4 text-sm text-on-surface-variant">{state.artifactType === 'SPEED_QUIZ' ? `Câu ${Math.min(state.currentIndex + 1, state.totalItems)}/${state.totalItems}` : `${state.totalItems} mục`}</p>
        <GameBoards type={state.artifactType} content={state.content} disabled={disabled} cells={cells} onCells={updateCells} onAnswer={submit} />
        {state.artifactType === 'CROSSWORD' && <p aria-live="polite" className="mt-3 text-sm text-on-surface-variant">{draftStatus}</p>}
      </div>}
      <button onClick={onExit} className="font-jakarta text-sm text-primary underline">{preview ? 'Đóng chơi thử' : finished ? 'Về trang nhập PIN' : 'Rời trò chơi'}</button>
    </div>
  </div>;
}
