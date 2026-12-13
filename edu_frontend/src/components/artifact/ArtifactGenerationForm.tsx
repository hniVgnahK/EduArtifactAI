import type { TemplateSetting } from '../../types/gameSession';
import { useEffect, useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiService } from '../../services/api';
import Button3D from '../ui/Button3D';

const ACCEPTED_EXTENSIONS = ['.pdf', '.pptx', '.docx'];
const MAX_FILE_SIZE_MB = 50;

type ArtifactType = 'SPEED_QUIZ' | 'MATCHING_PAIR' | 'CROSSWORD';
type CrosswordSize = 10 | 12 | 15;

interface FormState {
  file: File | null;
  title: string;
  artifactType: ArtifactType;
  numQuestions: number;
  timePerQuestion: number;
  crosswordSize: CrosswordSize;
  difficulty: string;
  language: string;
  focusArea: string;
}

interface ArtifactGenerationFormProps {
  cancelHref?: string;
}

const GAME_TYPES: Array<{ value: ArtifactType; label: string; description: string }> = [
  {
    value: 'SPEED_QUIZ',
    label: 'Speed Quiz',
    description: 'Trắc nghiệm bốn lựa chọn có đếm thời gian.',
  },
  {
    value: 'MATCHING_PAIR',
    label: 'Matching Pair',
    description: 'Ghép thuật ngữ với định nghĩa phù hợp.',
  },
  {
    value: 'CROSSWORD',
    label: 'Crossword',
    description: 'Giải ô chữ dựa trên nội dung bài giảng.',
  },
];

function getExtension(fileName: string): string {
  const lastDotIndex = fileName.lastIndexOf('.');
  return lastDotIndex === -1 ? '' : fileName.slice(lastDotIndex).toLowerCase();
}

function getCrosswordQuestionCount(size: CrosswordSize): number {
  return size === 10 ? 8 : size === 12 ? 9 : 12;
}

/**
 * Generates an artifact from a supported lecture file.
 * The form is shared by the dashboard and the dedicated creation route.
 */
export default function ArtifactGenerationForm({ cancelHref }: ArtifactGenerationFormProps) {
  const navigate = useNavigate();
  const [templates, setTemplates] = useState<TemplateSetting[]>([]);
  const [templatesLoaded, setTemplatesLoaded] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState<FormState>({
    file: null,
    title: '',
    artifactType: 'SPEED_QUIZ',
    numQuestions: 5,
    timePerQuestion: 15,
    crosswordSize: 10,
    difficulty: 'Trung bình',
    language: 'Tiếng Việt',
    focusArea: '',
  });
  const [isDragging, setIsDragging] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [fileError, setFileError] = useState('');
  const [submitError, setSubmitError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([apiService.getTemplates(), apiService.getUserPreferences()]).then(([settings, preferences]) => {
      if (!active) return;
      setTemplates(settings); setTemplatesLoaded(true);
      const first = settings.find(item => item.enabled);
      if (first) setForm(previous => ({ ...previous, artifactType: first.artifactType as ArtifactType, numQuestions: first.defaultCount, timePerQuestion: first.artifactType === 'SPEED_QUIZ' ? first.defaultSeconds : 15, difficulty: preferences.data.defaultDifficulty, language: preferences.data.defaultLanguage }));
    }).catch(() => { if (active) setSubmitError('Không tải được cấu hình. Vui lòng tải lại trang.'); });
    return () => { active = false; };
  }, []);

  const updateField = <K extends keyof FormState>(field: K, value: FormState[K]) => {
    setForm((previous) => ({ ...previous, [field]: value }));
  };

  const clearFile = (clearError = true) => {
    updateField('file', null);
    if (clearError) setFileError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const selectFile = (file: File) => {
    setFileError('');
    const extension = getExtension(file.name);

    if (!ACCEPTED_EXTENSIONS.includes(extension)) {
      setFileError('Chỉ hỗ trợ PDF, PPTX và DOCX. Hãy chuyển tệp .doc hoặc .ppt sang định dạng mới.');
      clearFile(false);
      return;
    }

    const sizeInMb = file.size / (1024 * 1024);
    if (sizeInMb > MAX_FILE_SIZE_MB) {
      setFileError(`Tệp có dung lượng ${sizeInMb.toFixed(1)} MB, vượt giới hạn ${MAX_FILE_SIZE_MB} MB.`);
      clearFile(false);
      return;
    }

    setForm((previous) => ({
      ...previous,
      file,
      title: previous.title || file.name.replace(/\.[^/.]+$/, ''),
    }));
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) selectFile(file);
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (!isSubmitting) setIsDragging(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node)) setIsDragging(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    if (isSubmitting) return;
    const file = event.dataTransfer.files?.[0];
    if (file) selectFile(file);
  };

  const selectGameType = (artifactType: ArtifactType) => {
    setForm((previous) => ({
      ...previous,
      artifactType,
      numQuestions: templates.find(item => item.artifactType === artifactType)?.defaultCount || previous.numQuestions,
      timePerQuestion: artifactType === 'SPEED_QUIZ' ? templates.find(item => item.artifactType === artifactType)?.defaultSeconds || 15 : previous.timePerQuestion,
    }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError('');

    if (!form.file) {
      setFileError('Hãy chọn tệp bài giảng trước khi tạo minigame.');
      return;
    }

    if (!form.title.trim()) {
      setSubmitError('Hãy nhập tiêu đề minigame.');
      return;
    }

    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('file', form.file);
      formData.append('title', form.title.trim());
      formData.append('artifactType', form.artifactType);
      formData.append(
        'numQuestions',
        String(form.artifactType === 'CROSSWORD' ? getCrosswordQuestionCount(form.crosswordSize) : form.numQuestions),
      );
      formData.append('timePerQuestion', String(form.timePerQuestion));
      formData.append('difficulty', form.difficulty);
      formData.append('language', form.language);
      formData.append('focusArea', form.focusArea.trim() || 'Tổng hợp kiến thức cốt lõi');

      const response = await apiService.generateArtifact(formData);
      navigate(`/artifacts/${response.data.id}`);
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Không thể tạo minigame. Vui lòng thử lại.');
      setIsSubmitting(false);
    }
  };

  const inputClassName = 'w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-unit-md py-unit-sm font-jakarta text-body-md text-on-surface outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-60';

  return (
    <form onSubmit={handleSubmit} className="space-y-unit-lg">
      <div
        onClick={() => !isSubmitting && fileInputRef.current?.click()}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`rounded-3xl border-2 border-dashed p-unit-xl text-center transition ${
          isDragging ? 'border-primary bg-primary-fixed/50' : 'border-outline-variant bg-surface-container-low'
        } ${isSubmitting ? 'cursor-not-allowed opacity-70' : 'cursor-pointer hover:border-primary hover:bg-primary-fixed/30'}`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept={ACCEPTED_EXTENSIONS.join(',')}
          onChange={handleFileChange}
          disabled={isSubmitting}
          className="hidden"
        />
        {form.file ? (
          <div className="mx-auto flex max-w-xl flex-col items-center gap-unit-sm sm:flex-row sm:text-left">
            <span className="material-symbols-outlined text-[32px] text-tertiary" aria-hidden="true">check_circle</span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-rubik text-label-lg text-on-surface">{form.file.name}</p>
              <p className="mt-1 font-jakarta text-body-sm text-on-surface-variant">
                {(form.file.size / (1024 * 1024)).toFixed(2)} MB · Sẵn sàng phân tích
              </p>
            </div>
            <div className="flex gap-unit-xs">
              <button type="button" onClick={(event) => { event.stopPropagation(); fileInputRef.current?.click(); }} disabled={isSubmitting} className="rounded-xl px-unit-md py-unit-xs font-rubik text-label-md text-primary hover:bg-primary-fixed disabled:cursor-not-allowed">
                Thay tệp
              </button>
              <button type="button" onClick={(event) => { event.stopPropagation(); clearFile(); }} disabled={isSubmitting} className="rounded-xl px-unit-md py-unit-xs font-rubik text-label-md text-error hover:bg-error-container disabled:cursor-not-allowed">
                Xóa
              </button>
            </div>
          </div>
        ) : (
          <>
            <span className="material-symbols-outlined text-[40px] text-primary" aria-hidden="true">upload_file</span>
            <p className="mt-unit-sm font-rubik text-headline-sm text-on-surface">Tải bài giảng lên</p>
            <p className="mx-auto mt-unit-xs max-w-lg font-jakarta text-body-sm text-on-surface-variant">
              Kéo thả hoặc chọn tệp PDF, PPTX hay DOCX. Với PDF scan, hãy nhận dạng chữ (OCR) trước khi tải lên.
            </p>
            <p className="mt-unit-xs font-jakarta text-body-sm text-on-surface-variant">Tối đa 50 MB và 50 trang/slide; có đọc ghi chú PowerPoint.</p>
          </>
        )}
      </div>
      {fileError && <p className="font-jakarta text-body-sm text-error" role="alert">{fileError}</p>}

      {form.file && (
        <>
          <div className="grid gap-unit-md sm:grid-cols-2">
            <label className="block sm:col-span-2">
              <span className="mb-unit-xs block font-rubik text-label-md text-on-surface">Tiêu đề minigame</span>
              <input type="text" value={form.title} onChange={(event) => updateField('title', event.target.value)} disabled={isSubmitting} maxLength={200} className={inputClassName} />
            </label>
            <fieldset className="sm:col-span-2">
              <legend className="mb-unit-xs font-rubik text-label-md text-on-surface">Loại minigame</legend>
              <div className="grid gap-unit-sm md:grid-cols-3">
                {GAME_TYPES.map((gameType) => (
                  <button key={gameType.value} type="button" onClick={() => selectGameType(gameType.value)} disabled={isSubmitting || !templatesLoaded || !templates.find(item => item.artifactType === gameType.value)?.enabled} className={`rounded-2xl border-2 p-unit-md text-left transition ${form.artifactType === gameType.value ? 'border-primary bg-primary-fixed/50' : 'border-outline-variant bg-surface-container-lowest hover:border-primary'}`}>
                    <span className="block font-rubik text-label-md text-on-surface">{gameType.label}</span>
                    <span className="mt-unit-2xs block font-jakarta text-body-sm text-on-surface-variant">{gameType.description}</span>
                  </button>
                ))}
              </div>
            </fieldset>
          </div>
          <div className="grid gap-unit-md sm:grid-cols-2">
            {form.artifactType === 'SPEED_QUIZ' && (
              <>
                <label className="block">
                  <span className="mb-unit-xs block font-rubik text-label-md text-on-surface">Số câu hỏi</span>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={form.numQuestions}
                    onChange={(event) => updateField('numQuestions', Math.max(1, Math.min(50, Number(event.target.value))))}
                    disabled={isSubmitting}
                    className={inputClassName}
                  />
                </label>
                <label className="block">
                  <span className="mb-unit-xs block font-rubik text-label-md text-on-surface">Thời gian mỗi câu (giây)</span>
                  <input
                    type="number"
                    min={5}
                    max={120}
                    value={form.timePerQuestion}
                    onChange={(event) => updateField('timePerQuestion', Math.max(5, Math.min(120, Number(event.target.value))))}
                    disabled={isSubmitting}
                    className={inputClassName}
                  />
                </label>
              </>
            )}
            {form.artifactType === 'MATCHING_PAIR' && (
              <label className="block sm:col-span-2">
                <span className="mb-unit-xs block font-rubik text-label-md text-on-surface">Số cặp ghép</span>
                <input
                  type="number"
                  min={4}
                  max={50}
                  value={form.numQuestions}
                  onChange={(event) => updateField('numQuestions', Math.max(4, Math.min(50, Number(event.target.value))))}
                  disabled={isSubmitting}
                  className={inputClassName}
                />
              </label>
            )}
            {form.artifactType === 'CROSSWORD' && (
              <label className="block sm:col-span-2">
                <span className="mb-unit-xs block font-rubik text-label-md text-on-surface">Kích thước lưới</span>
                <select
                  value={form.crosswordSize}
                  onChange={(event) => updateField('crosswordSize', Number(event.target.value) as CrosswordSize)}
                  disabled={isSubmitting}
                  className={inputClassName}
                >
                  <option value={10}>10 × 10</option>
                  <option value={12}>12 × 12</option>
                  <option value={15}>15 × 15</option>
                </select>
              </label>
            )}
            <label className="block">
              <span className="mb-unit-xs block font-rubik text-label-md text-on-surface">Độ khó</span>
              <select value={form.difficulty} onChange={(event) => updateField('difficulty', event.target.value)} disabled={isSubmitting} className={inputClassName}>
                <option value="easy">Dễ</option>
                <option value="medium">Trung bình</option>
                <option value="hard">Khó</option>
                <option value="very_hard">Rất khó</option>
              </select>
            </label>
            <label className="block">
              <span className="mb-unit-xs block font-rubik text-label-md text-on-surface">Ngôn ngữ</span>
              <select value={form.language} onChange={(event) => updateField('language', event.target.value)} disabled={isSubmitting} className={inputClassName}>
                <option value="vi">Tiếng Việt</option>
                <option value="en">Tiếng Anh</option>
              </select>
            </label>
            <label className="block sm:col-span-2">
              <span className="mb-unit-xs block font-rubik text-label-md text-on-surface">Trọng tâm kiến thức <span className="font-jakarta text-body-sm font-normal text-on-surface-variant">(không bắt buộc)</span></span>
              <textarea
                value={form.focusArea}
                onChange={(event) => updateField('focusArea', event.target.value)}
                disabled={isSubmitting}
                rows={2}
                maxLength={500}
                placeholder="Ví dụ: định lý, công thức và cách vận dụng"
                className={`${inputClassName} resize-y placeholder:text-on-surface-variant`}
              />
            </label>
          </div>
          {submitError && <p className="font-jakarta text-body-sm text-error" role="alert">{submitError}</p>}
          <div className="flex flex-col-reverse gap-unit-sm border-t border-outline-variant pt-unit-lg sm:flex-row sm:justify-end">
            {cancelHref && (
              <button
                type="button"
                onClick={() => navigate(cancelHref)}
                disabled={isSubmitting}
                className="rounded-xl px-unit-lg py-unit-sm font-rubik text-label-lg text-on-surface transition hover:bg-surface-container disabled:cursor-not-allowed disabled:opacity-60"
              >
                Hủy
              </button>
            )}
            <Button3D type="submit" variant="primary" disabled={isSubmitting || !templatesLoaded || !templates.find(item => item.artifactType === form.artifactType)?.enabled} className="w-full sm:w-auto">
              {isSubmitting ? 'Đang tạo minigame...' : 'Tạo minigame'}
            </Button3D>
          </div>
        </>
      )}
    </form>
  );
}
