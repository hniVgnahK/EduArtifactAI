import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { apiService } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useSignupPolicy } from '../../hooks/useSignupPolicy';

export default function PasswordRecoveryPage({ reset = false }: { reset?: boolean }) {
  const [token] = useState(() => reset ? (new URLSearchParams(window.location.hash.slice(1)).get('token') ?? '') : '');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);
  const { logout } = useAuth();
  const { policy, policyLoadFailed } = useSignupPolicy(!reset);
  const validToken = /^[A-Za-z0-9_-]{43}$/.test(token);
  const unavailable = reset ? !validToken : !policy?.passwordResetEnabled;

  useEffect(() => {
    if (!reset) return;
    if (window.location.hash) window.history.replaceState(window.history.state, '', window.location.pathname);
    const referrer = document.querySelector('meta[name="referrer"]');
    const previous = referrer?.getAttribute('content');
    referrer?.setAttribute('content', 'no-referrer');
    return () => {
      if (previous) referrer?.setAttribute('content', previous);
    };
  }, [reset]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || unavailable) return;
    setError('');
    const form = event.currentTarget;
    const fields = new FormData(form);
    const password = String(fields.get('password') ?? '');
    const confirmation = String(fields.get('confirmation') ?? '');
    if (reset && password !== confirmation) {
      setError('Mật khẩu xác nhận chưa khớp.');
      return;
    }
    setBusy(true);
    try {
      if (reset) {
        await apiService.confirmPasswordReset(token, password);
        form.reset();
        logout();
        setSuccess('Đã đặt lại mật khẩu. Hãy đăng nhập lại bằng mật khẩu mới.');
      } else {
        setSuccess(await apiService.requestPasswordReset(String(fields.get('email') ?? '').trim()));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xử lý yêu cầu. Hãy thử lại.');
    } finally {
      setBusy(false);
    }
  }

  return <main className="grid min-h-screen place-items-center bg-lavender p-4">
    <section className="w-full max-w-md space-y-4 rounded-3xl bg-white p-8 shadow">
      <h1 className="font-rubik text-2xl">{reset ? 'Đặt lại mật khẩu' : 'Quên mật khẩu'}</h1>
      {error && <p role="alert" className="text-sm text-error">{error}</p>}
      {success ? <p role="status" className="text-sm">{success}</p>
        : reset && !validToken ? <p role="alert" className="text-sm">Liên kết không hợp lệ. Hãy yêu cầu liên kết mới.</p>
        : !reset && (policyLoadFailed || (policy && !policy.passwordResetEnabled))
          ? <p role="alert" className="text-sm">Chưa thể gửi email khôi phục. Hãy thử lại sau.</p>
          : !reset && !policy ? <p role="status" className="text-sm">Đang tải cấu hình…</p>
          : <form onSubmit={(event) => void submit(event)} className="space-y-4">
            {reset ? <>
              <label className="block text-sm">Mật khẩu mới
                <input name="password" type="password" autoComplete="new-password" minLength={6} maxLength={72} required
                  className="mt-1 w-full rounded-xl border p-3" />
              </label>
              <label className="block text-sm">Nhập lại mật khẩu mới
                <input name="confirmation" type="password" autoComplete="new-password" required
                  className="mt-1 w-full rounded-xl border p-3" />
              </label>
            </> : <>
              <p className="text-sm text-on-surface-variant">Nhập email của tài khoản EduArtifact. Nếu bạn chỉ dùng Google, hãy tiếp tục đăng nhập qua Google.</p>
              <label className="block text-sm">Email
                <input name="email" type="email" autoComplete="email" maxLength={254} required
                  className="mt-1 w-full rounded-xl border p-3" />
              </label>
            </>}
            <button type="submit" disabled={busy || unavailable} className="w-full rounded-xl bg-primary-600 p-3 font-semibold text-white disabled:opacity-50">
              {busy ? 'Đang xử lý…' : reset ? 'Lưu mật khẩu mới' : 'Gửi liên kết'}
            </button>
          </form>}
      <div className="flex flex-wrap gap-4 text-sm text-primary">
        <Link to="/login" className="underline">Quay lại đăng nhập</Link>
        {reset && !success && <Link to="/forgot-password" className="underline">Yêu cầu liên kết mới</Link>}
      </div>
    </section>
  </main>;
}
