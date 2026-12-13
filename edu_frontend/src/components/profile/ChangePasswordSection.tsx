import { useEffect, useState } from 'react';
import type { ChangePasswordRequest } from '../../types';
import { apiService } from '../../services/api';

export default function ChangePasswordSection() {
  const [formData, setFormData] = useState<ChangePasswordRequest & { confirmPassword: string }>({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordMode, setPasswordMode] = useState<'loading' | 'local' | 'google' | 'error'>('loading');

  useEffect(() => {
    let active = true;
    apiService.getUserProfile().then(({data}) => {
      if (active) setPasswordMode(data.hasLocalPassword === false ? 'google' : 'local');
    }).catch(() => { if (active) setPasswordMode('error'); });
    return () => { active = false; };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (formData.newPassword !== formData.confirmPassword) {
      setError('Mật khẩu mới không khớp');
      return;
    }

    if (formData.newPassword.length < 6) {
      setError('Mật khẩu mới phải có ít nhất 6 ký tự');
      return;
    }

    setIsLoading(true);

    try {
      await apiService.changePassword({
        currentPassword: formData.currentPassword,
        newPassword: formData.newPassword,
      });
      setSuccess('Đổi mật khẩu thành công!');
      setFormData({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err: any) {
      setError(err.message || 'Đổi mật khẩu thất bại');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="rounded-2xl bg-surface-container-lowest p-unit-xl shadow-md">
      <h2 className="font-rubik text-headline-md text-on-surface mb-unit-lg">Đổi mật khẩu</h2>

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

      {passwordMode === 'loading' && <p role="status">Đang tải thông tin tài khoản…</p>}
      {passwordMode === 'google' && <p>Tài khoản này đăng nhập qua Google. Hãy đổi hoặc khôi phục mật khẩu trong tài khoản Google.</p>}
      {passwordMode === 'error' && <p role="alert" className="text-error">Không tải được thông tin tài khoản. Hãy tải lại trang để thử lại.</p>}
      {passwordMode === 'local' && <form onSubmit={handleSubmit} className="space-y-unit-lg">
        <div>
          <label className="block font-jakarta text-label-lg text-on-surface mb-unit-xs">
            Mật khẩu hiện tại
          </label>
          <div className="relative">
            <input
              type={showCurrentPassword ? 'text' : 'password'}
              value={formData.currentPassword}
              onChange={(e) => setFormData({ ...formData, currentPassword: e.target.value })}
              className="w-full rounded-xl border border-outline-variant bg-surface-container-low px-unit-md py-unit-sm font-jakarta text-body-md text-on-surface outline-none transition placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20"
              required
            />
            <button 
              type="button" 
              onClick={() => setShowCurrentPassword(!showCurrentPassword)}
              className="absolute right-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center text-on-surface-variant hover:text-on-surface cursor-pointer"
              aria-label={showCurrentPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
            >
              <span className="material-symbols-outlined">
                {showCurrentPassword ? 'visibility_off' : 'visibility'}
              </span>
            </button>
          </div>
        </div>

        <div>
          <label className="block font-jakarta text-label-lg text-on-surface mb-unit-xs">
            Mật khẩu mới
          </label>
          <div className="relative">
            <input
              type={showNewPassword ? 'text' : 'password'}
              value={formData.newPassword}
              onChange={(e) => setFormData({ ...formData, newPassword: e.target.value })}
              className="w-full rounded-xl border border-outline-variant bg-surface-container-low px-unit-md py-unit-sm font-jakarta text-body-md text-on-surface outline-none transition placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20"
              required
              minLength={6}
            />
            <button 
              type="button" 
              onClick={() => setShowNewPassword(!showNewPassword)}
              className="absolute right-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center text-on-surface-variant hover:text-on-surface cursor-pointer"
              aria-label={showNewPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
            >
              <span className="material-symbols-outlined">
                {showNewPassword ? 'visibility_off' : 'visibility'}
              </span>
            </button>
          </div>
        </div>

        <div>
          <label className="block font-jakarta text-label-lg text-on-surface mb-unit-xs">
            Xác nhận mật khẩu mới
          </label>
          <div className="relative">
            <input
              type={showConfirmPassword ? 'text' : 'password'}
              value={formData.confirmPassword}
              onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
              className="w-full rounded-xl border border-outline-variant bg-surface-container-low px-unit-md py-unit-sm font-jakarta text-body-md text-on-surface outline-none transition placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20"
              required
              minLength={6}
            />
            <button 
              type="button" 
              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
              className="absolute right-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center text-on-surface-variant hover:text-on-surface cursor-pointer"
              aria-label={showConfirmPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
            >
              <span className="material-symbols-outlined">
                {showConfirmPassword ? 'visibility_off' : 'visibility'}
              </span>
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="rounded-xl bg-primary-600 px-unit-lg py-unit-sm font-rubik text-label-lg text-white transition hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isLoading ? 'Đang lưu...' : 'Đổi mật khẩu'}
        </button>
      </form>}
    </div>
  );
}
