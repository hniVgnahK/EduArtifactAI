import { useState } from 'react';
import type { CrosswordDraftEntry } from '../../types';

interface RegenerateOptions {
  questionContext: string;
  difficulty: string;
  language: string;
}

interface CrosswordEditorProps {
  size: number;
  entries: CrosswordDraftEntry[];
  regeneratingIndex: number | null;
  onChange: (index: number, entry: CrosswordDraftEntry) => void;
  onDelete: (index: number) => void;
  onAdd: () => void;
  onRegenerate: (index: number, options: RegenerateOptions) => Promise<boolean>;
}

/** Editor for clue-answer drafts; grid placement remains backend-owned. */
export default function CrosswordEditor({
  size, entries, regeneratingIndex, onChange, onDelete, onAdd, onRegenerate,
}: CrosswordEditorProps) {
  const [modalIndex, setModalIndex] = useState<number | null>(null);
  const [context, setContext] = useState('');
  const [difficulty, setDifficulty] = useState('Trung binh');
  const [language, setLanguage] = useState('Tieng Viet');

  const submitRegenerate = async () => {
    if (modalIndex === null) return;
    const succeeded = await onRegenerate(modalIndex, {
      questionContext: context,
      difficulty,
      language,
    });
    if (succeeded) {
      setModalIndex(null);
      setContext('');
    }
  };

  return (
    <div className="bg-white rounded-xl shadow-sm p-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-lg font-medium text-gray-900">Clue va dap an</h2>
          <p className="text-sm text-gray-500">Luoi {size}x{size} duoc dung lai khi Regenerate hoac luu.</p>
        </div>
        <button type="button" onClick={onAdd} className="text-sm font-medium text-primary-600 hover:text-primary-700">
          + Them tu
        </button>
      </div>

      <div className="space-y-3">
        {entries.map((entry, index) => (
          <div key={index} className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="font-rubik text-label-md text-on-surface">Tu {index + 1}</span>
              <div className="flex items-center gap-3">
                <button type="button" onClick={() => setModalIndex(index)} disabled={regeneratingIndex !== null}
                  className="text-sm font-medium text-secondary disabled:opacity-50">
                  {regeneratingIndex === index ? 'Dang sinh...' : 'AI Regenerate'}
                </button>
                <button type="button" onClick={() => onDelete(index)} disabled={entries.length <= 2}
                  className="text-sm font-medium text-error disabled:opacity-40">Xoa</button>
              </div>
            </div>
            <label className="block text-sm font-medium text-on-surface-variant">Dap an</label>
            <input value={entry.answer} maxLength={12}
              onChange={(event) => onChange(index, { ...entry, answer: event.target.value.toUpperCase().replace(/\s/g, '') })}
              className="mt-1 w-full rounded-xl border border-outline-variant px-3 py-2 font-rubik uppercase focus:border-primary focus:ring-2 focus:ring-primary/20"
              placeholder="3-12 chu cai" />
            <label className="mt-3 block text-sm font-medium text-on-surface-variant">Goi y</label>
            <textarea value={entry.clue} rows={2}
              onChange={(event) => onChange(index, { ...entry, clue: event.target.value })}
              className="mt-1 w-full rounded-xl border border-outline-variant px-3 py-2 focus:border-primary focus:ring-2 focus:ring-primary/20"
              placeholder="Nhap goi y cho dap an" />
          </div>
        ))}
      </div>

      {modalIndex !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="font-rubik text-lg font-semibold">AI Regenerate tu {modalIndex + 1}</h3>
            <textarea value={context} onChange={(event) => setContext(event.target.value)} rows={3}
              className="mt-4 w-full rounded-xl border border-outline-variant px-3 py-2" placeholder="Trong tam noi dung (tuy chon)" />
            <div className="mt-3 grid grid-cols-2 gap-3">
              <select value={difficulty} onChange={(event) => setDifficulty(event.target.value)} className="rounded-xl border border-outline-variant px-3 py-2">
                <option value="De">De</option><option value="Trung binh">Trung binh</option><option value="Kho">Kho</option>
              </select>
              <select value={language} onChange={(event) => setLanguage(event.target.value)} className="rounded-xl border border-outline-variant px-3 py-2">
                <option value="Tieng Viet">Tieng Viet</option><option value="Tieng Anh">Tieng Anh</option>
              </select>
            </div>
            <div className="mt-6 flex gap-3">
              <button type="button" onClick={() => setModalIndex(null)} className="flex-1 rounded-xl bg-gray-100 px-4 py-2">Huy</button>
              <button type="button" onClick={submitRegenerate} disabled={regeneratingIndex !== null}
                className="flex-1 rounded-xl bg-secondary px-4 py-2 font-medium text-white disabled:opacity-50">Sinh lai</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
