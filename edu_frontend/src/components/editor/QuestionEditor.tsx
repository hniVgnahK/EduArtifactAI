import { useState } from 'react';
import type { SpeedQuizQuestion } from '../../types';
import AiRegenerateButton from './AiRegenerateButton';

interface QuestionEditorProps {
  artifactId: string;
  artifactType: string;
  draftContentJson: string;
  question: SpeedQuizQuestion;
  questionNumber: number;
  onChange: (updated: SpeedQuizQuestion) => void;
  onDelete: () => void;
}

/**
 * Form chinh sua 1 cau hoi Speed Quiz.
 * Cho phep sua noi dung cau hoi, 4 lua chon, va lua chon dap an dung.
 * Co the mo rong/thu nho de giam chiem khong gian.
 */
export default function QuestionEditor({
  artifactId,
  artifactType,
  draftContentJson,
  question,
  questionNumber,
  onChange,
  onDelete,
}: QuestionEditorProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);

  const updateField = (field: keyof SpeedQuizQuestion, value: unknown) => {
    onChange({ ...question, [field]: value });
  };

  const updateOption = (index: number, value: string) => {
    const currentOptions = question.options || ['', '', '', ''];
    const newOptions = [...currentOptions];
    // Ensure we have at least 4 options
    while (newOptions.length < 4) {
      newOptions.push('');
    }
    newOptions[index] = value;
    onChange({ ...question, options: newOptions });
  };

  return (
    <div className="border border-gray-200 rounded-lg bg-white">
      {/* Header */}
      <div className="flex justify-between items-center p-4 bg-gray-50 border-b border-gray-200 rounded-t-lg">
        <button
          type="button"
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="flex items-center gap-2 text-left flex-1"
        >
          <svg
            className={`w-4 h-4 text-gray-500 transition-transform ${isCollapsed ? '' : 'rotate-90'}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
          <span className="font-medium text-gray-900">Question {questionNumber}</span>
          {!isCollapsed && (
            <span className="text-sm text-gray-500 truncate">- {(question.question || '').substring(0, 50)}</span>
          )}
        </button>

        <div className="flex items-center gap-2">
          <AiRegenerateButton
            artifactId={artifactId}
            questionIndex={questionNumber - 1}
            artifactType={artifactType}
            draftContentJson={draftContentJson}
            onRegenerated={(newQuestion) => onChange(newQuestion as SpeedQuizQuestion)}
          />
          <button
            type="button"
            onClick={onDelete}
            className="text-red-500 hover:text-red-700 transition"
            title="Xoa cau hoi"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M1 7h22M9 7V4a1 1 0 011-1h4a1 1 0 011 1v3" />
            </svg>
          </button>
        </div>
      </div>

      {/* Body */}
      {!isCollapsed && (
        <div className="p-4 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Noi dung cau hoi</label>
            <textarea
              value={question.question}
              onChange={(e) => updateField('question', e.target.value)}
              rows={2}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 text-sm"
              placeholder="Nhap noi dung cau hoi..."
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Cac lua chon</label>
            <div className="space-y-2">
              {(question.options || ['', '', '', '']).map((option, index) => (
                <div key={index} className="flex items-center gap-2">
                  <input
                    type="radio"
                    name={`correct-answer-${questionNumber}`}
                    checked={question.answer_index === index}
                    onChange={() => updateField('answer_index', index)}
                    className="w-4 h-4 text-green-600 focus:ring-green-500"
                  />
                  <span className="w-8 text-sm font-medium text-gray-600">
                    {String.fromCharCode(65 + index)}.
                  </span>
                  <input
                    type="text"
                    value={option}
                    onChange={(e) => updateOption(index, e.target.value)}
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 text-sm"
                    placeholder={`Lua chon ${String.fromCharCode(65 + index)}`}
                  />
                </div>
              ))}
            </div>
            <p className="text-xs text-gray-500 mt-2">
              Chon radio button de danh dau dap an dung.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}