import { useRef, useState } from 'react';
import type { PlayerContent, SubmitAnswer } from '../../types/gameSession';

const tile = 'w-full min-h-16 rounded-2xl border-2 border-outline-variant bg-surface-container-lowest p-4 text-left font-jakarta text-on-surface break-words transition hover:border-primary focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50';

export interface GameBoardsProps {
  type: string;
  content: PlayerContent;
  disabled: boolean;
  cells: Record<string, string>;
  onCells: (cells: Record<string, string>) => void;
  onAnswer: (answer: Omit<SubmitAnswer, 'submissionId'>) => Promise<void>;
}

export default function GameBoards(props: GameBoardsProps) {
  if (props.type === 'SPEED_QUIZ') return <QuizBoard {...props} />;
  if (props.type === 'MATCHING_PAIR') return <MatchingBoard {...props} />;
  return <CrosswordBoard {...props} />;
}

function QuizBoard({ content, disabled, onAnswer }: GameBoardsProps) {
  if (!content.question) return <p role="status" className="py-8 text-center">Đang chuyển câu…</p>;
  const colors = ['bg-secondary-container border-secondary-700 text-on-secondary-container', 'bg-cyan-600 border-cyan-800 text-white', 'bg-amber-400 border-amber-600 text-amber-950', 'bg-tertiary-container border-tertiary text-on-tertiary'];
  return <section className="space-y-5">
    <h2 className="font-rubik text-headline-md text-on-surface">{content.question.question}</h2>
    <div className="grid gap-3 sm:grid-cols-2">
      {content.question.options.map((option, index) => <button key={index} disabled={disabled} className={`min-h-20 rounded-2xl border-b-4 p-5 text-left font-jakarta text-body-lg transition hover:-translate-y-0.5 active:translate-y-1 active:border-b-0 disabled:opacity-50 ${colors[index]}`} onClick={() => void onAnswer({ selectedAnswer: index })}>
        <span className="mr-3 inline-flex h-8 w-8 items-center justify-center rounded-full bg-primary-fixed font-rubik text-primary">{'ABCD'[index]}</span>{option}
      </button>)}
    </div>
  </section>;
}

function MatchingBoard({ content, disabled, onAnswer }: GameBoardsProps) {
  const [selected, setSelected] = useState<string | null>(null);
  const drag = useRef<{ id: string; x: number; y: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const match = async (termId: string, definitionId: string) => { if (disabled) return; await onAnswer({ termId, definitionId }); setSelected(null); };
  return <section>
    <p className="mb-4 font-jakarta text-on-surface-variant">Kéo thẻ thuật ngữ vào định nghĩa, hoặc chọn hai thẻ bằng chạm/bàn phím.</p>
    <div className="grid grid-cols-2 gap-3 md:gap-6">
      <div className="space-y-3"><h2 className="font-rubik text-headline-sm">Thuật ngữ</h2>
        {content.terms?.map(term => <button key={term.id} disabled={disabled} aria-pressed={selected === term.id}
          className={`${tile} ${selected === term.id ? 'border-primary bg-primary-fixed' : ''}`} style={{ touchAction: 'none' }}
          onPointerDown={event => { if (disabled) return; drag.current = { id: term.id, x: event.clientX, y: event.clientY, moved: false }; event.currentTarget.setPointerCapture(event.pointerId); setSelected(term.id); }}
          onPointerMove={event => { if (drag.current && Math.hypot(event.clientX - drag.current.x, event.clientY - drag.current.y) > 8) drag.current.moved = true; }}
          onPointerCancel={() => { drag.current = null; }}
          onPointerUp={event => {
            const active = drag.current; drag.current = null;
            if (!active?.moved) return;
            suppressClick.current = true;
            const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-definition-id]');
            if (target?.dataset.definitionId) void match(active.id, target.dataset.definitionId);
          }}
          onClick={() => { if (suppressClick.current) { suppressClick.current = false; return; } setSelected(term.id); }}>
          {term.text}
        </button>)}
      </div>
      <div className="space-y-3"><h2 className="font-rubik text-headline-sm">Định nghĩa</h2>
        {content.definitions?.map(definition => <button key={definition.id} data-definition-id={definition.id} disabled={disabled || !selected} className={tile} onClick={() => { if (selected) void match(selected, definition.id); }}>{definition.text}</button>)}
      </div>
    </div>
  </section>;
}

function CrosswordBoard({ content, cells, onCells, disabled, onAnswer }: GameBoardsProps) {
  const size = content.size || 10;
  const active = new Map(content.grid?.map(cell => [`${cell.row}:${cell.col}`, cell]));
  const [direction, setDirection] = useState<'ACROSS' | 'DOWN'>('ACROSS');
  const focusNext = (row: number, col: number) => document.getElementById(`crossword-${row}:${col}`)?.focus();
  return <section className="space-y-4">
    <p className="text-sm text-on-surface-variant">Dùng phím mũi tên để di chuyển. Bản nháp được lưu khi bạn nhập.</p>
    <div className="mx-auto max-w-xl overflow-x-auto pb-3">
      <div role="group" aria-label="Lưới ô chữ" className="grid gap-0.5" style={{ gridTemplateColumns: `repeat(${size}, minmax(28px, 1fr))`, minWidth: size * 30 }}>
        {Array.from({ length: size * size }, (_, index) => {
          const row = Math.floor(index / size), col = index % size, key = `${row}:${col}`, cell = active.get(key);
          return cell ? <label key={key} className="relative aspect-square rounded border border-outline-variant bg-surface-container-lowest">
            {cell.is_start && <span className="pointer-events-none absolute left-0.5 top-0 text-[9px] text-primary">{content.clues?.find(clue => clue.start_row === row && clue.start_col === col)?.number}</span>}
            <input id={`crossword-${key}`} aria-label={`Hàng ${row + 1}, cột ${col + 1}`} disabled={disabled} value={cells[key] || ''} maxLength={1} autoComplete="off" className="h-full w-full rounded bg-transparent pt-1 text-center font-rubik uppercase text-on-surface focus:outline-2 focus:outline-primary"
              onChange={event => { const value = event.target.value.toLocaleUpperCase().replace(/[^\p{L}]/gu, '').slice(-1); onCells({ ...cells, [key]: value }); if (value) focusNext(row + (direction === 'DOWN' ? 1 : 0), col + (direction === 'ACROSS' ? 1 : 0)); }}
              onKeyDown={event => { const moves: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }; const move = moves[event.key]; if (move) { event.preventDefault(); setDirection(move[0] ? 'DOWN' : 'ACROSS'); focusNext(row + move[0], col + move[1]); } }} />
          </label> : <span key={key} className="aspect-square rounded bg-surface-container-high" />;
        })}
      </div>
    </div>
    <div className="grid gap-4 sm:grid-cols-2">{(['ACROSS', 'DOWN'] as const).map(dir => <div key={dir}><h3 className="mb-2 font-rubik">{dir === 'ACROSS' ? 'Hàng ngang' : 'Hàng dọc'}</h3>{content.clues?.filter(c => c.direction === dir).map(clue => <button key={clue.id} className="mb-2 block text-left text-sm text-on-surface-variant hover:text-primary" onClick={() => { setDirection(dir); focusNext(clue.start_row, clue.start_col); }}>{clue.number}. {clue.clue} ({clue.length})</button>)}</div>)}</div>
    <button className={`${tile} bg-primary-container text-on-primary text-center`} disabled={disabled} onClick={() => void onAnswer({ cells, finish: true })}>Nộp bài ô chữ</button>
  </section>;
}
