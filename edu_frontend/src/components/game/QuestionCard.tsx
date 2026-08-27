import type { SpeedQuizQuestion } from '../../types';

interface QuestionCardProps {
  question: SpeedQuizQuestion;
  questionNumber: number;
  totalQuestions: number;
  selectedAnswer: number | null;
  isAnswerLocked: boolean;
  onSelectAnswer: (index: number) => void;
}

const OPTION_LABELS = ['A', 'B', 'C', 'D'];

/**
 * Hien thi 1 cau hoi trong Speed Quiz voi 4 lua chon.
 * Khi da tra loi (isAnswerLocked=true): highlight dap an dung/sai.
 */
export default function QuestionCard({
  question,
  questionNumber,
  totalQuestions,
  selectedAnswer,
  isAnswerLocked,
  onSelectAnswer,
}: QuestionCardProps) {
  const getOptionClass = (index: number): string => {
    const base =
      'w-full p-4 rounded-lg border-2 text-left transition-all flex items-center gap-4 cursor-pointer';

    if (!isAnswerLocked) {
      return selectedAnswer === index
        ? `${base} border-primary-500 bg-primary-50`
        : `${base} border-gray-200 bg-white hover:border-primary-300 hover:bg-primary-50`;
    }

    // Sau khi tra loi: highlight dap an
    if (index === question.answer_index) {
      return `${base} border-green-500 bg-green-50 cursor-default`;
    }
    if (index === selectedAnswer && index !== question.answer_index) {
      return `${base} border-red-500 bg-red-50 cursor-default`;
    }
    return `${base} border-gray-200 bg-white opacity-60 cursor-default`;
  };

  const getOptionIcon = (index: number) => {
    if (!isAnswerLocked) {
      return (
        <div
          className={`w-10 h-10 rounded-full flex items-center justify-center font-bold ${
            selectedAnswer === index
              ? 'bg-primary-500 text-white'
              : 'bg-gray-100 text-gray-600'
          }`}
        >
          {OPTION_LABELS[index]}
        </div>
      );
    }

    if (index === question.answer_index) {
      return (
        <div className="w-10 h-10 rounded-full flex items-center justify-center bg-green-500 text-white">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </div>
      );
    }
    if (index === selectedAnswer) {
      return (
        <div className="w-10 h-10 rounded-full flex items-center justify-center bg-red-500 text-white">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </div>
      );
    }
    return (
      <div className="w-10 h-10 rounded-full flex items-center justify-center bg-gray-100 text-gray-600 font-bold">
        {OPTION_LABELS[index]}
      </div>
    );
  };

  return (
    <div className="bg-white rounded-2xl shadow-xl p-8 max-w-2xl w-full mx-auto">
      <div className="flex justify-between items-center mb-6">
        <span className="text-sm font-medium text-gray-500">
          Question {questionNumber} / {totalQuestions}
        </span>
        <span className="text-sm font-medium text-gray-500">
          Speed Quiz
        </span>
      </div>

      <h2 className="text-2xl font-bold text-gray-900 mb-8 leading-relaxed">
        {question.question}
      </h2>

      <div className="space-y-3">
        {question.options.map((option, index) => (
          <button
            key={index}
            type="button"
            disabled={isAnswerLocked}
            onClick={() => onSelectAnswer(index)}
            className={getOptionClass(index)}
          >
            {getOptionIcon(index)}
            <span className="flex-1 text-lg">{option}</span>
          </button>
        ))}
      </div>
    </div>
  );
}