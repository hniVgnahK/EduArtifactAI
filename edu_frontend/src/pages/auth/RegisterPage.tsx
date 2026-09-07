import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import Button3D from '../../components/ui/Button3D';
import Badge from '../../components/ui/Badge';

export default function RegisterPage() {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (password !== confirmPassword) {
      setError('Mật khẩu không khớp');
      return;
    }

    if (password.length < 6) {
      setError('Mật khẩu phải có ít nhất 6 ký tự');
      return;
    }

    setIsLoading(true);

    try {
      await register(username, email, password);
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-surface py-12 px-4 font-jakarta">
      {/* Background ambient glow */}
      <div className="fixed top-20 left-1/4 w-96 h-96 bg-primary/5 rounded-full blur-3xl pointer-events-none"></div>
      <div className="fixed bottom-20 right-1/4 w-80 h-80 bg-secondary/10 rounded-full blur-3xl pointer-events-none"></div>

      <div className="max-w-lg w-full space-y-unit-lg z-10">
        {/* Header with logo */}
        <div className="text-center">
          <div className="inline-flex items-center gap-unit-sm mb-unit-md">
            <div className="w-12 h-12 rounded-2xl bg-primary flex items-center justify-center shadow-3d-md shadow-primary-dark">
              <span className="material-symbols-outlined text-on-primary text-[28px]">sports_esports</span>
            </div>
            <div className="flex flex-col leading-tight text-left">
              <span className="font-rubik text-2xl font-bold text-primary tracking-tight">EduArtifact</span>
              <span className="font-rubik text-xs font-extrabold uppercase tracking-wider text-secondary">Play Arena</span>
            </div>
          </div>
          
          <Badge variant="primary" size="md" icon={<span>🧑‍🏫</span>}>
            Dành riêng cho Cán bộ & Giảng viên
          </Badge>
          
          <h1 className="font-rubik text-headline-lg text-on-surface tracking-tight mt-unit-md mb-unit-xs">
            Tạo tài khoản Giảng viên
          </h1>
          <p className="font-jakarta text-body-md text-on-surface-variant max-w-md mx-auto">
            Bắt đầu biến bài giảng thành trò chơi tương tác chỉ sau vài bước đơn giản. <span className="text-tertiary font-semibold">Hoàn toàn miễn phí.</span>
          </p>
        </div>

        {/* Main card */}
        <div className="bg-surface-container-lowest rounded-3xl p-unit-2xl shadow-xl border border-surface-container-high">
          {/* Social Sign-Up Buttons */}
          <div className="space-y-unit-sm mb-unit-lg">
            <button
              type="button"
              className="w-full flex items-center justify-center gap-unit-sm py-unit-sm px-unit-md rounded-2xl bg-surface-container-low hover:bg-surface-container border border-outline-variant/80 text-on-surface font-rubik text-label-md font-bold shadow-sm transition-all"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
              </svg>
              Đăng ký nhanh bằng tài khoản Google
            </button>

            <button
              type="button"
              className="w-full flex items-center justify-center gap-unit-sm py-unit-sm px-unit-md rounded-2xl bg-surface-container-low hover:bg-surface-container border border-outline-variant/80 text-on-surface font-rubik text-label-md font-bold shadow-sm transition-all"
            >
              <svg className="w-5 h-5" viewBox="0 0 23 23">
                <path fill="#f35325" d="M1 1h10v10H1z"/>
                <path fill="#81bc06" d="M12 1h10v10H12z"/>
                <path fill="#05a6f0" d="M1 12h10v10H1z"/>
                <path fill="#ffba08" d="M12 12h10v10H12z"/>
              </svg>
              Tài khoản Microsoft / Trường học
            </button>
          </div>

          {/* Divider */}
          <div className="relative my-unit-lg flex items-center justify-center">
            <div className="w-full h-px bg-surface-container-highest"></div>
            <span className="absolute px-unit-md bg-surface-container-lowest font-rubik text-label-sm text-outline tracking-wide uppercase">
              hoặc đăng ký bằng email giáo viên
            </span>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-unit-md">
            {error && (
              <div className="bg-error-container border-2 border-error text-error px-unit-md py-unit-sm rounded-xl font-jakarta text-body-sm">
                {error}
              </div>
            )}

            {/* Full Name field */}
            <div>
              <label htmlFor="username" className="block font-rubik text-label-md font-bold text-on-surface mb-unit-xs">
                Họ và tên của Thầy / Cô
              </label>
              <div className="relative flex items-center">
                <span className="material-symbols-outlined absolute left-3.5 text-outline text-[20px]">person</span>
                <input
                  id="username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full pl-11 pr-unit-md py-unit-sm bg-surface-container-low hover:border-primary/50 focus:bg-surface-container-lowest focus:border-primary focus:ring-2 focus:ring-primary/20 rounded-xl text-on-surface placeholder:text-outline font-jakarta text-body-md border border-outline-variant/70 outline-none transition-all"
                  placeholder="Ví dụ: Thầy Hoàng Nam hoặc Cô Minh Anh"
                  required
                />
              </div>
            </div>

            {/* Email field */}
            <div>
              <label htmlFor="email" className="block font-rubik text-label-md font-bold text-on-surface mb-unit-xs">
                Email công tác / giảng dạy
              </label>
              <div className="relative flex items-center">
                <span className="material-symbols-outlined absolute left-3.5 text-outline text-[20px]">mail</span>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-11 pr-unit-md py-unit-sm bg-surface-container-low hover:border-primary/50 focus:bg-surface-container-lowest focus:border-primary focus:ring-2 focus:ring-primary/20 rounded-xl text-on-surface placeholder:text-outline font-jakarta text-body-md border border-outline-variant/70 outline-none transition-all"
                  placeholder="name@school.edu.vn"
                  required
                />
              </div>
            </div>

            {/* Password field */}
            <div>
              <div className="flex items-center justify-between mb-unit-xs">
                <label htmlFor="password" className="font-rubik text-label-md font-bold text-on-surface">
                  Mật khẩu
                </label>
                <span className="font-jakarta text-body-sm text-outline text-xs">Tối thiểu 8 ký tự</span>
              </div>
              <div className="relative flex items-center">
                <span className="material-symbols-outlined absolute left-3.5 text-outline text-[20px]">lock</span>
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-11 pr-11 py-unit-sm bg-surface-container-low hover:border-primary/50 focus:bg-surface-container-lowest focus:border-primary focus:ring-2 focus:ring-primary/20 rounded-xl text-on-surface placeholder:text-outline font-jakarta text-body-md border border-outline-variant/70 outline-none transition-all"
                  placeholder="Nhập mật khẩu an toàn"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 text-outline hover:text-on-surface transition"
                >
                  <span className="material-symbols-outlined text-[20px]">
                    {showPassword ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              </div>
              <p className="font-jakarta text-outline text-xs mt-unit-2xs">Nên kết hợp chữ cái, chữ số để bảo vệ ngân hàng bài giảng.</p>
            </div>

            {/* Confirm Password field */}
            <div>
              <label htmlFor="confirmPassword" className="block font-rubik text-label-md font-bold text-on-surface mb-unit-xs">
                Xác nhận mật khẩu
              </label>
              <div className="relative flex items-center">
                <span className="material-symbols-outlined absolute left-3.5 text-outline text-[20px]">lock</span>
                <input
                  id="confirmPassword"
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full pl-11 pr-unit-md py-unit-sm bg-surface-container-low hover:border-primary/50 focus:bg-surface-container-lowest focus:border-primary focus:ring-2 focus:ring-primary/20 rounded-xl text-on-surface placeholder:text-outline font-jakarta text-body-md border border-outline-variant/70 outline-none transition-all"
                  placeholder="Nhập lại mật khẩu"
                  required
                />
              </div>
            </div>

            {/* Trust statement */}
            <div className="flex items-center gap-unit-xs py-unit-xs px-unit-xs text-on-surface-variant bg-surface-container-low rounded-xl">
              <span className="material-symbols-outlined text-tertiary text-[18px] shrink-0">verified</span>
              <span className="font-jakarta text-body-sm">
                Dành cho cán bộ giảng dạy, giáo viên và chuyên viên đào tạo.
              </span>
            </div>

            {/* Submit button */}
            <div className="pt-unit-sm">
              <Button3D
                variant="primary"
                size="lg"
                fullWidth
                type="submit"
                disabled={isLoading}
              >
                <span className="material-symbols-outlined text-[20px]">how_to_reg</span>
                {isLoading ? 'Đang tạo tài khoản...' : 'Tạo Tài Khoản Giảng Viên (Miễn phí)'}
              </Button3D>
            </div>

            {/* Terms & Privacy note */}
            <p className="font-jakarta text-body-sm text-on-surface-variant text-center leading-relaxed px-unit-sm">
              Bằng cách đăng ký, thầy cô đồng ý với{' '}
              <a href="#" className="text-primary hover:underline font-semibold">Điều khoản sử dụng</a>
              {' '}và{' '}
              <a href="#" className="text-primary hover:underline font-semibold">Chính sách bảo mật dữ liệu giáo dục</a>.
            </p>
          </form>

          {/* Sign-in link */}
          <div className="mt-unit-lg pt-unit-md border-t border-surface-container text-center">
            <p className="font-jakarta text-body-sm text-on-surface-variant">
              Thầy cô đã có tài khoản?{' '}
              <Link to="/login" className="text-primary font-bold hover:underline inline-flex items-center gap-1">
                Đăng nhập ngay
                <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
              </Link>
            </p>
          </div>
        </div>

        {/* Student link */}
        <div className="bg-surface-container-lowest/70 backdrop-blur-sm border border-surface-container rounded-2xl px-unit-lg py-unit-sm flex flex-col sm:flex-row items-center justify-center gap-unit-sm text-center">
          <span className="font-jakarta text-body-sm text-on-surface-variant">Dành cho học sinh / sinh viên:</span>
          <Link to="/game/join" className="font-rubik text-label-md font-bold text-secondary hover:underline inline-flex items-center gap-unit-2xs">
            <span className="material-symbols-outlined text-[16px]">tag</span>
            Vào phòng chơi với mã PIN
          </Link>
        </div>
      </div>
    </div>
  );
}
