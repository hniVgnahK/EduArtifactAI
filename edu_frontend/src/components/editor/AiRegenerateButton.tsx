import { useState } from 'react';
import { apiService } from '../../services/api';
import type { SpeedQuizQuestion, MatchingPair } from '../../types';

interface AiRegenerateButtonProps {
  artifactId: string;
  questionIndex: number;
  artifactType: string;
  onRegenerated: (newQuestion: SpeedQuizQuestion | MatchingPair) => void;
}

/**
 * Nut AI sinh lai 1 cau hoi (Speed Quiz) hoac 1 cap (Matching).
 * Hien thi modal cho phep giang vien nhap context truoc khi goi AI.
 */
export default function AiRegenerateButton({
  artifactId,
  questionIndex,
  artifactType,
  onRegenerated,
}: AiRegenerateButtonProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [questionContext, setQuestionContext] = useState('');
  const [difficulty, setDifficulty] = useState('Trung binh');
  const [language, setLanguage] = useState('Tieng Viet');
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [error, setError] = useState('');

  const handleRegenerate = async () => {
    setIsRegenerating(true);
    setError('');
    try {
      const response = await apiService.regenerateQuestion(artifactId, questionIndex, {
        questionContext,
        difficulty,
        language,
      });

      console.log('[DEBUG] API response:', response);
      console.log('[DEBUG] response.data:', response.data);
      console.log('[DEBUG] contentJson:', response.data.contentJson);

      // Parse contentJson tu response
      const updatedContent = JSON.parse(response.data.contentJson);
      console.log('[DEBUG] parsed contentJson:', updatedContent);
      console.log('[DEBUG] isArray:', Array.isArray(updatedContent));
      console.log('[DEBUG] looking for questionIndex:', questionIndex);

      let extractedItem: SpeedQuizQuestion | MatchingPair | null = null;

      // AI Service tra ve contentJson khong nhat quat:
      // - Speed Quiz: [array] - KHONG co key "questions"
      // - Matching Pair: {pairs: [...]} - co key "pairs"
      if (artifactType === 'SPEED_QUIZ') {
        // contentJson la array [], lay truc tiep theo index
        extractedItem = Array.isArray(updatedContent)
          ? updatedContent[questionIndex] ?? null
          : (updatedContent.questions?.[questionIndex] ?? null);
      } else if (artifactType === 'MATCHING_PAIR') {
        // contentJson la object {pairs: [...]}
        extractedItem = updatedContent.pairs?.[questionIndex] ?? null;
      }

      console.log('[DEBUG] extractedItem:', extractedItem);

      if (extractedItem) {
        onRegenerated(extractedItem);
      } else {
        setError('AI tra ve ket qua khong dung dinh dang');
      }

      setIsModalOpen(false);
      setQuestionContext('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Loi khi goi AI');
    } finally {
      setIsRegenerating(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setIsModalOpen(true)}
        disabled={isRegenerating}
        className="inline-flex items-center gap-1 text-sm text-secondary-600 hover:text-secondary-700 disabled:opacity-50 transition"
        title="AI sinh lai"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
        </svg>
        AI
      </button>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl shadow-2xl p-6 max-w-md w-full">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold text-gray-900">AI Regenerate Question</h3>
              <button
                onClick={() => setIsModalOpen(false)}
                disabled={isRegenerating}
                className="text-gray-400 hover:text-gray-600"
                aria-label="Close"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Context (optional)
                </label>
                <textarea
                  value={questionContext}
                  onChange={(e) => setQuestionContext(e.target.value)}
                  rows={3}
                  placeholder="Goi y noi dung can tap trung (vi du: 'Cau hoi ve dinh ly Pythagoras')"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Difficulty</label>
                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 text-sm"
                  >
                    <option value="De">De</option>
                    <option value="Trung binh">Trung binh</option>
                    <option value="Kho">Kho</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Language</label>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 text-sm"
                  >
                    <option value="Tieng Viet">Tieng Viet</option>
                    <option value="Tieng Anh">Tieng Anh</option>
                  </select>
                </div>
              </div>

              {error && (
                <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-lg text-sm">
                  {error}
                </div>
              )}
            </div>

            <div className="flex gap-3 mt-6">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                disabled={isRegenerating}
                className="flex-1 py-2 px-4 bg-gray-100 text-gray-700 font-medium rounded-lg hover:bg-gray-200 disabled:opacity-50 transition"
              >
                Huy
              </button>
              <button
                type="button"
                onClick={handleRegenerate}
                disabled={isRegenerating}
                className="flex-1 py-2 px-4 bg-secondary-600 text-white font-medium rounded-lg hover:bg-secondary-700 disabled:opacity-50 transition"
              >
                {isRegenerating ? 'Dang sinh...' : 'Sinh lai'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}