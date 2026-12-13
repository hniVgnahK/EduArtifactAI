import type { MatchingPair } from '../../types';
import AiRegenerateButton from './AiRegenerateButton';

interface PairEditorProps {
  artifactId: string;
  artifactType: string;
  draftContentJson: string;
  pair: MatchingPair;
  pairNumber: number;
  onChange: (updated: MatchingPair) => void;
  onDelete: () => void;
}

/**
 * Form chinh sua 1 cap ghep Matching (term + definition).
 */
export default function PairEditor({
  artifactId,
  artifactType,
  draftContentJson,
  pair,
  pairNumber,
  onChange,
  onDelete,
}: PairEditorProps) {
  const updateField = (field: keyof MatchingPair, value: string) => {
    onChange({ ...pair, [field]: value });
  };

  return (
    <div className="border border-gray-200 rounded-lg bg-white">
      <div className="flex justify-between items-center p-4 bg-gray-50 border-b border-gray-200 rounded-t-lg">
        <span className="font-medium text-gray-900">Cap {pairNumber}</span>

        <div className="flex items-center gap-2">
          <AiRegenerateButton
            artifactId={artifactId}
            questionIndex={pairNumber - 1}
            artifactType={artifactType}
            draftContentJson={draftContentJson}
            onRegenerated={(newPair) => onChange(newPair as MatchingPair)}
          />
          <button
            type="button"
            onClick={onDelete}
            className="text-red-500 hover:text-red-700 transition"
            title="Xoa cap"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M1 7h22M9 7V4a1 1 0 011-1h4a1 1 0 011 1v3" />
            </svg>
          </button>
        </div>
      </div>

      <div className="p-4 space-y-3">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Thuat ngu (Term)
          </label>
          <input
            type="text"
            value={pair.term}
            onChange={(e) => updateField('term', e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 text-sm"
            placeholder="Vi du: API"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Dinh nghia (Definition)
          </label>
          <textarea
            value={pair.definition}
            onChange={(e) => updateField('definition', e.target.value)}
            rows={2}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 text-sm"
            placeholder="Viet dinh nghia tuong ung..."
          />
        </div>
      </div>
    </div>
  );
}