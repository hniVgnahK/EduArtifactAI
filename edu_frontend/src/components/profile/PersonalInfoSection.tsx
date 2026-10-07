import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import type { UpdateProfileRequest } from '../../types';
import { apiService } from '../../services/api';

export default function PersonalInfoSection() {
  const { user, updateUserInfo } = useAuth();
  const [formData, setFormData] = useState<UpdateProfileRequest>({
    username: user?.username || '',
    email: user?.email || '',
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setIsLoading(true);

    try {
      const response = await apiService.updateProfile(formData);
      updateUserInfo(response.data.username, response.data.email);
      setSuccess('Cập nhật thông tin thành công!');
    } catch (err: any) {
      setError(err.message || 'Cập nhật thất bại');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="rounded-2xl bg-surface-container-lowest p-unit-xl shadow-md">
      <h2 className="font-rubik text-headline-md text-on-surface mb-unit-lg">Thông tin cá nhân</h2>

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
            Tên đăng nhập
          </label>
          <input
            type="text"
            value={formData.username}
            onChange={(e) => setFormData({ ...formData, username: e.target.value })}
            className="w-full rounded-xl border border-outline-variant bg-surface-container-low px-unit-md py-unit-sm font-jakarta text-body-md text-on-surface outline-none transition placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20"
            required
            minLength={3}
            maxLength={50}
          />
        </div>

        <div>
          <label className="block font-jakarta text-label-lg text-on-surface mb-unit-xs">
            Email
          </label>
          {/* <input
            type="email"
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            className="w-full rounded-xl border border-outline-variant bg-surface-container-low px-unit-md py-unit-sm font-jakarta text-body-md text-on-surface outline-none transition placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20"
            readOnly
          /> */}
          <div className="w-full rounded-xl border border-outline-variant bg-surface-container-low px-unit-md py-unit-sm font-jakarta text-body-md text-on-surface outline-none transition placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20 opacity-60">
            {formData.email}
          </div>
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="rounded-xl bg-primary-600 px-unit-lg py-unit-sm font-rubik text-label-lg text-white transition hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isLoading ? 'Đang lưu...' : 'Lưu thay đổi'}
        </button>
      </form>
    </div>
  );
}
