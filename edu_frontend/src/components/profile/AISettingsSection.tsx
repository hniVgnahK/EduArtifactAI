import { useState, useEffect } from 'react';
import type { UserPreferences } from '../../types';
import { apiService } from '../../services/api';

export default function AISettingsSection() {
  const [preferences, setPreferences] = useState<UserPreferences>({
    defaultDifficulty: 'medium',
    defaultNumQuestions: 10,
    defaultLanguage: 'vi',
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    loadPreferences();
  }, []);

  const loadPreferences = async () => {
    try {
      setIsLoading(true);
      const response = await apiService.getUserPreferences();
      setPreferences(response.data);
    } catch (err: any) {
      setError(err.message || 'Không thể tải cài đặt');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setIsSaving(true);

    try {
      await apiService.updateUserPreferences(preferences);
      setSuccess('Cập nhật cài đặt thành công!');
    } catch (err: any) {
      setError(err.message || 'Cập nhật thất bại');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-unit-3xl">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary-600 border-t-transparent"></div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl bg-surface-container-lowest p-unit-xl shadow-md">
      <h2 className="font-rubik text-headline-md text-on-surface mb-unit-lg">Cài đặt AI mặc định</h2>
      <p className="font-jakarta text-body-md text-on-surface-variant mb-unit-lg">
        Các cài đặt này sẽ được áp dụng mặc định khi tạo artifact mới
      </p>

      {error && (
        <div className="mb-unit-md rounded-xl bg-red-50 px-unit-md py-unit-sm text-body-sm text-red-600">
          {error}
        </div>
      )}

      {success && (
        <div className="mb-unit-md rounded-xl bg-green-50 px-unit-md py-unit-sm text-body-sm text-green-600">
          {success}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-unit-lg">
        <div>
          <label className="block font-jakarta text-label-lg text-on-surface mb-unit-xs">
            Độ khó mặc định
          </label>
          <select
            value={preferences.defaultDifficulty}
            onChange={(e) => setPreferences({ ...preferences, defaultDifficulty: e.target.value as 'easy' | 'medium' | 'hard' })}
            className="w-full rounded-xl border border-outline-variant bg-surface-container-low px-unit-md py-unit-sm font-jakarta text-body-md text-on-surface outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
          >
            <option value="easy">Dễ</option>
            <option value="medium">Trung bình</option>
            <option value="hard">Khó</option>
          </select>
        </div>

        <div>
          <label className="block font-jakarta text-label-lg text-on-surface mb-unit-xs">
            Số câu hỏi mặc định
          </label>
          <input
            type="number"
            min="1"
            max="50"
            value={preferences.defaultNumQuestions}
            onChange={(e) => setPreferences({ ...preferences, defaultNumQuestions: parseInt(e.target.value) || 10 })}
            className="w-full rounded-xl border border-outline-variant bg-surface-container-low px-unit-md py-unit-sm font-jakarta text-body-md text-on-surface outline-none transition placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20"
          />
        </div>

        <div>
          <label className="block font-jakarta text-label-lg text-on-surface mb-unit-xs">
            Ngôn ngữ mặc định
          </label>
          <select
            value={preferences.defaultLanguage}
            onChange={(e) => setPreferences({ ...preferences, defaultLanguage: e.target.value as 'vi' | 'en' })}
            className="w-full rounded-xl border border-outline-variant bg-surface-container-low px-unit-md py-unit-sm font-jakarta text-body-md text-on-surface outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
          >
            <option value="vi">Tiếng Việt</option>
            <option value="en">English</option>
          </select>
        </div>

        <button
          type="submit"
          disabled={isSaving}
          className="rounded-xl bg-primary-600 px-unit-lg py-unit-sm font-rubik text-label-lg text-white transition hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isSaving ? 'Đang lưu...' : 'Lưu cài đặt'}
        </button>
      </form>
    </div>
  );
}
