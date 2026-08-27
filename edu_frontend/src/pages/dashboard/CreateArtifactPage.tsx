import { useState, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { apiService } from '../../services/api';

const ACCEPTED_EXTENSIONS = ['.pdf', '.pptx', '.ppt', '.docx', '.doc'];
const MAX_FILE_SIZE_MB = 10;

type ArtifactType = 'SPEED_QUIZ' | 'MATCHING_PAIR';

interface FormState {
  file: File | null;
  title: string;
  artifactType: ArtifactType;
  numQuestions: number;
  timePerQuestion: number;
  difficulty: string;
  language: string;
  focusArea: string;
}

/**
 * CreateArtifactPage - Upload file bai giang de AI sinh minigame moi.
 * Form gom: file, title, artifact type, cau hinh cau hoi, do kho, ngon ngu, focus area.
 */
export default function CreateArtifactPage() {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState<FormState>({
    file: null,
    title: '',
    artifactType: 'SPEED_QUIZ',
    numQuestions: 5,
    timePerQuestion: 15,
    difficulty: 'Trung binh',
    language: 'Tieng Viet',
    focusArea: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fileError, setFileError] = useState('');

  const updateField = <K extends keyof FormState>(field: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFileError('');
    const file = e.target.files?.[0];
    if (!file) {
      updateField('file', null);
      return;
    }

    const extension = '.' + file.name.split('.').pop()?.toLowerCase();
    if (!ACCEPTED_EXTENSIONS.includes(extension)) {
      setFileError(
        `Dinh dang file khong ho tro. Chi chap nhan: ${ACCEPTED_EXTENSIONS.join(', ')}`
      );
      updateField('file', null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    const sizeMB = file.size / (1024 * 1024);
    if (sizeMB > MAX_FILE_SIZE_MB) {
      setFileError(`File qua lon (${sizeMB.toFixed(1)}MB). Gioi han ${MAX_FILE_SIZE_MB}MB.`);
      updateField('file', null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    updateField('file', file);
    if (!form.title) {
      // Auto-fill title tu ten file
      const baseName = file.name.replace(/\.[^/.]+$/, '');
      updateField('title', baseName);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!form.file) {
      setFileError('Vui long chon file bai giang.');
      return;
    }

    if (!form.title.trim()) {
      setError('Vui long nhap tieu de.');
      return;
    }

    setIsSubmitting(true);

    try {
      const formData = new FormData();
      formData.append('file', form.file);
      formData.append('title', form.title.trim());
      formData.append('artifactType', form.artifactType);
      formData.append('numQuestions', String(form.numQuestions));
      formData.append('timePerQuestion', String(form.timePerQuestion));
      formData.append('difficulty', form.difficulty);
      formData.append('language', form.language);
      formData.append('focusArea', form.focusArea || 'Tong hop kien thuc cot loi');

      const response = await apiService.generateArtifact(formData);
      const artifactId = response.data.id;

      navigate(`/artifacts/${artifactId}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Loi khi tao minigame';
      setError(message);
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-4">
              <Link to="/artifacts" className="text-gray-600 hover:text-gray-900">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
              </Link>
              <h1 className="text-xl font-semibold text-gray-900">Tao Minigame Moi</h1>
            </div>
          </div>
        </div>
      </header>

      {/* Main */}
      <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Info banner */}
        <div className="mb-6 bg-blue-50 border border-blue-200 text-blue-800 px-4 py-3 rounded-lg flex items-start gap-2">
          <svg className="w-5 h-5 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <div className="text-sm">
            <p className="font-medium">Upload bai giang de AI sinh minigame</p>
            <p className="text-blue-700 mt-0.5">
              Chap nhan PDF, PowerPoint, Word. Toi da {MAX_FILE_SIZE_MB}MB.
              AI se phan tich noi dung va tao cau hoi tu dong.
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-6 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="bg-white rounded-xl shadow-sm p-8 space-y-6">
          {/* File Upload */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              File bai giang <span className="text-red-500">*</span>
            </label>
            <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-primary-400 transition">
              <input
                ref={fileInputRef}
                type="file"
                accept={ACCEPTED_EXTENSIONS.join(',')}
                onChange={handleFileSelect}
                disabled={isSubmitting}
                className="hidden"
                id="file-upload"
              />
              {form.file ? (
                <div className="flex items-center justify-center gap-3">
                  <svg className="w-8 h-8 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <div className="text-left">
                    <p className="font-medium text-gray-900">{form.file.name}</p>
                    <p className="text-xs text-gray-500">
                      {(form.file.size / (1024 * 1024)).toFixed(2)} MB
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      updateField('file', null);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    className="ml-2 text-red-500 hover:text-red-700"
                    disabled={isSubmitting}
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              ) : (
                <label htmlFor="file-upload" className="cursor-pointer block">
                  <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                  </svg>
                  <p className="mt-2 text-sm text-gray-600">
                    <span className="font-medium text-primary-600 hover:text-primary-700">
                      Click de chon file
                    </span>{' '}
                    hoac keo tha vao day
                  </p>
                  <p className="text-xs text-gray-500 mt-1">
                    PDF, PPTX, DOCX - Toi da {MAX_FILE_SIZE_MB}MB
                  </p>
                </label>
              )}
            </div>
            {fileError && (
              <p className="mt-2 text-sm text-red-600">{fileError}</p>
            )}
          </div>

          {/* Title */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Tieu de minigame <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => updateField('title', e.target.value)}
              disabled={isSubmitting}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
              placeholder="Vi du: Bai 5 - Dinh ly Pythagoras"
              maxLength={200}
            />
          </div>

          {/* Artifact Type */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Loai minigame
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => updateField('artifactType', 'SPEED_QUIZ')}
                disabled={isSubmitting}
                className={`p-4 border-2 rounded-lg text-left transition ${
                  form.artifactType === 'SPEED_QUIZ'
                    ? 'border-primary-500 bg-primary-50'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <div className="flex items-center gap-2 mb-1">
                  <svg className="w-5 h-5 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                  <span className="font-medium text-gray-900">Speed Quiz</span>
                </div>
                <p className="text-xs text-gray-600">
                  Trac nghiem 4 lua chon, dem nguoc thoi gian
                </p>
              </button>
              <button
                type="button"
                onClick={() => updateField('artifactType', 'MATCHING_PAIR')}
                disabled={isSubmitting}
                className={`p-4 border-2 rounded-lg text-left transition ${
                  form.artifactType === 'MATCHING_PAIR'
                    ? 'border-primary-500 bg-primary-50'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <div className="flex items-center gap-2 mb-1">
                  <svg className="w-5 h-5 text-secondary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 2a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-2a4 4 0 00-5.656-5.656l-1.1 1.1" />
                  </svg>
                  <span className="font-medium text-gray-900">Matching Pair</span>
                </div>
                <p className="text-xs text-gray-600">
                  Ghep thuat ngu voi dinh nghia
                </p>
              </button>
            </div>
          </div>

          {/* Config Grid */}
          {form.artifactType === 'SPEED_QUIZ' && (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  So cau hoi
                </label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={form.numQuestions}
                  onChange={(e) => updateField('numQuestions', Math.max(1, Math.min(20, Number(e.target.value))))}
                  disabled={isSubmitting}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Thoi gian/cau (giay)
                </label>
                <input
                  type="number"
                  min={5}
                  max={60}
                  value={form.timePerQuestion}
                  onChange={(e) => updateField('timePerQuestion', Math.max(5, Math.min(60, Number(e.target.value))))}
                  disabled={isSubmitting}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                />
              </div>
            </div>
          )}

          {/* Difficulty & Language */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Do kho
              </label>
              <select
                value={form.difficulty}
                onChange={(e) => updateField('difficulty', e.target.value)}
                disabled={isSubmitting}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
              >
                <option value="De">De</option>
                <option value="Trung binh">Trung binh</option>
                <option value="Kho">Kho</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Ngon ngu
              </label>
              <select
                value={form.language}
                onChange={(e) => updateField('language', e.target.value)}
                disabled={isSubmitting}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
              >
                <option value="Tieng Viet">Tieng Viet</option>
                <option value="Tieng Anh">Tieng Anh</option>
              </select>
            </div>
          </div>

          {/* Focus Area */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Focus area <span className="text-gray-400 text-xs">(optional)</span>
            </label>
            <textarea
              value={form.focusArea}
              onChange={(e) => updateField('focusArea', e.target.value)}
              disabled={isSubmitting}
              rows={2}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
              placeholder="Goi y noi dung AI can tap trung (vi du: 'Dinh ly va cong thuc')"
              maxLength={500}
            />
          </div>

          {/* Submit */}
          <div className="flex gap-3 pt-4 border-t border-gray-200">
            <button
              type="button"
              onClick={() => navigate('/artifacts')}
              disabled={isSubmitting}
              className="py-2.5 px-6 bg-gray-100 text-gray-700 font-medium rounded-lg hover:bg-gray-200 disabled:opacity-50 transition"
            >
              Huy
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !form.file}
              className="flex-1 py-2.5 px-6 bg-primary-600 text-white font-medium rounded-lg hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed transition flex items-center justify-center gap-2"
            >
              {isSubmitting ? (
                <>
                  <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  AI dang phan tich file...
                </>
              ) : (
                'Tao Minigame'
              )}
            </button>
          </div>

          {/* AI Processing Hint */}
          {isSubmitting && (
            <div className="text-center text-xs text-gray-500">
              Qua trinh nay co the mat 30-60 giay tuy do phuc tap cua bai giang.
            </div>
          )}
        </form>
      </main>
    </div>
  );
}