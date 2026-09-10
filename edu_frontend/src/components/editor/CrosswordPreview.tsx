import type { CrosswordContent } from '../../types';

interface CrosswordPreviewProps {
  content: CrosswordContent | null;
  isStale: boolean;
}

/** Read-only grid and clue preview rebuilt by the backend. */
export default function CrosswordPreview({ content, isStale }: CrosswordPreviewProps) {
  if (!content) return <p className="py-8 text-center text-gray-500">Chua co luoi Crossword hop le.</p>;
  const cells = new Map(content.grid.map((cell) => [`${cell.row}-${cell.col}`, cell]));
  const startNumbers = new Map(content.clues.map((clue) => [`${clue.start_row}-${clue.start_col}`, clue.number]));
  return (
    <div className="space-y-4">
      {isStale && <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">Ban nhap da thay doi. Luoi dang hien thi la preview hop le gan nhat.</div>}
      <div className="overflow-auto rounded-2xl bg-surface-container-low p-3">
        <div className="mx-auto grid w-fit gap-0.5" style={{ gridTemplateColumns: `repeat(${content.size}, minmax(0, 1fr))` }}>
          {Array.from({ length: content.size * content.size }, (_, index) => {
            const row = Math.floor(index / content.size);
            const col = index % content.size;
            const cell = cells.get(`${row}-${col}`);
            return <div key={`${row}-${col}`} className={`relative h-7 w-7 rounded-sm sm:h-8 sm:w-8 ${cell ? 'border border-primary/30 bg-white' : 'bg-on-surface'}`}>
              {startNumbers.has(`${row}-${col}`) && <span className="absolute left-0.5 top-0 text-[8px] font-bold text-primary">{startNumbers.get(`${row}-${col}`)}</span>}
              {cell && <span className="flex h-full items-center justify-center pt-1 font-rubik text-xs font-bold text-on-surface">{cell.letter}</span>}
            </div>;
          })}
        </div>
      </div>
      {(['ACROSS', 'DOWN'] as const).map((direction) => <div key={direction}>
        <h4 className="mb-2 font-rubik text-sm font-bold text-primary">{direction === 'ACROSS' ? 'Hang ngang' : 'Hang doc'}</h4>
        <div className="space-y-2">{content.clues.filter((clue) => clue.direction === direction).map((clue) => <div key={`${direction}-${clue.number}`} className="rounded-xl bg-surface-container-low px-3 py-2 text-sm"><strong>{clue.number}.</strong> {clue.clue} <span className="text-on-surface-variant">({clue.answer.length} chu)</span></div>)}</div>
      </div>)}
    </div>
  );
}
