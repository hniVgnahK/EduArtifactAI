import type { CrosswordContent, MatchingPair, SpeedQuizQuestion } from '../../types';
import CrosswordPreview from './CrosswordPreview';

interface LivePreviewProps {
  artifactType: string;
  title: string;
  questions: SpeedQuizQuestion[];
  pairs: MatchingPair[];
  crossword: CrosswordContent | null;
  crosswordPreviewStale: boolean;
}

/**
 * Live preview hien thi noi dung game theo artifactType.
 * Cap nhat real-time moi khi user chinh sua ben Editor.
 */
export default function LivePreview({
  artifactType,
  title,
  questions,
  pairs,
  crossword,
  crosswordPreviewStale,
}: LivePreviewProps) {
  if (artifactType === 'SPEED_QUIZ') {
    return (
      <div className="space-y-4">
        <div className="bg-gradient-to-r from-primary-100 to-secondary-100 rounded-lg p-4">
          <p className="text-xs text-primary-700 uppercase font-medium">Speed Quiz Preview</p>
          <h3 className="text-lg font-bold text-gray-900">{title || '(Chua co tieu de)'}</h3>
          <p className="text-sm text-gray-600 mt-1">{questions.length} cau hoi</p>
        </div>

        {questions.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <p>Chua co cau hoi nao. Hay them cau hoi o ben trai.</p>
          </div>
        ) : (
          questions.map((q, index) => (
            <div key={index} className="border border-gray-200 rounded-lg p-4 bg-white">
              <p className="font-medium text-gray-900 mb-2">
                <span className="inline-block w-6 h-6 rounded-full bg-primary-500 text-white text-xs text-center leading-6 mr-2">
                  {index + 1}
                </span>
                {q.question || '(Cau hoi trong)'}
              </p>
              <div className="space-y-1.5 mt-2 ml-8">
                {(q.options || []).map((opt, optIndex) => (
                  <div
                    key={optIndex}
                    className={`text-sm px-3 py-1.5 rounded flex items-center gap-2 ${
                      optIndex === q.answer_index
                        ? 'bg-green-100 text-green-800 font-medium'
                        : 'bg-gray-50 text-gray-700'
                    }`}
                  >
                    <span className="font-medium">{String.fromCharCode(65 + optIndex)}.</span>
                    <span>{opt || `(Lua chon ${String.fromCharCode(65 + optIndex)})`}</span>
                    {optIndex === q.answer_index && (
                      <svg className="w-4 h-4 ml-auto text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    );
  }

  if (artifactType === 'MATCHING_PAIR') {
    return (
      <div className="space-y-4">
        <div className="bg-gradient-to-r from-secondary-100 to-primary-100 rounded-lg p-4">
          <p className="text-xs text-secondary-700 uppercase font-medium">Matching Game Preview</p>
          <h3 className="text-lg font-bold text-gray-900">{title || '(Chua co tieu de)'}</h3>
          <p className="text-sm text-gray-600 mt-1">{pairs.length} cap ghep</p>
        </div>

        {pairs.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <p>Chua co cap ghep nao. Hay them cap ghep o ben trai.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2">
            {pairs.map((pair, index) => (
              <div
                key={pair.id ?? index}
                className="border border-gray-200 rounded-lg p-3 bg-white flex items-start gap-3"
              >
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-secondary-500 text-white text-sm flex items-center justify-center font-bold">
                  {pair.id ?? (index + 1)}
                </div>
                <div className="flex-1">
                  <p className="font-semibold text-gray-900">{pair.term || '(Thuat ngu trong)'}</p>
                  <p className="text-sm text-gray-600 mt-1">{pair.definition || '(Dinh nghia trong)'}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (artifactType === 'CROSSWORD') {
    return (
      <div className="space-y-4">
        <div className="rounded-xl bg-gradient-to-r from-primary-fixed to-secondary-fixed p-4">
          <p className="text-xs font-medium uppercase text-primary">Crossword Preview</p>
          <h3 className="text-lg font-bold text-on-surface">{title || '(Chua co tieu de)'}</h3>
          <p className="mt-1 text-sm text-on-surface-variant">
            {crossword?.clues.length ?? 0} clue-answer
          </p>
        </div>
        <CrosswordPreview content={crossword} isStale={crosswordPreviewStale} />
      </div>
    );
  }

  return (
    <div className="text-center py-8 text-gray-500">
      <p>Loai artifact khong duoc ho tro: <code>{artifactType}</code></p>
    </div>
  );
}