import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import ArtifactGenerationForm from '../../components/artifact/ArtifactGenerationForm';

export default function DashboardPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [roomCode, setRoomCode] = useState('');

  const handleJoinRoom = (event: React.FormEvent) => {
    event.preventDefault();
    if (roomCode.trim()) {
      navigate(`/game/${roomCode.trim().toUpperCase()}`);
    }
  };

  return (
    <div className="min-h-screen bg-lavender font-jakarta">
      <header className="fixed top-0 z-50 w-full border-b border-surface-container bg-surface-container-lowest/90 backdrop-blur-xl shadow-sm">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-unit-lg">
          <div className="inline-flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-primary-600 flex items-center justify-center shadow-lg">
              <svg className="w-7 h-7 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 4a2 2 0 114 0v1a1 1 0 001 1h3a1 1 0 011 1v3a1 1 0 01-1 1h-1a2 2 0 100 4h1a1 1 0 011 1v3a1 1 0 01-1 1h-3a1 1 0 01-1-1v-1a2 2 0 10-4 0v1a1 1 0 01-1 1H7a1 1 0 01-1-1v-3a1 1 0 00-1-1H4a2 2 0 110-4h1a1 1 0 001-1V7a1 1 0 011-1h3a1 1 0 001-1V4z" />
              </svg>
            </div>
            <span className="text-3xl font-bold text-gray-900">EduArtifact</span>
          </div>
          <div className="flex items-center gap-unit-md">
            {user?.role === 'ADMIN' && <button onClick={() => navigate('/admin')} className="rounded-xl bg-primary-fixed px-4 py-2 text-primary">Quản trị</button>}
            <button
              onClick={() => navigate('/profile')}
              className="hidden rounded-xl bg-surface-container px-unit-md py-unit-xs font-jakarta text-label-md text-on-surface transition hover:bg-surface-container-high sm:inline"
            >
              {user?.username}
            </button>
            <button
              onClick={logout}
              className="rounded-xl bg-surface-container px-unit-md py-unit-xs font-rubik text-label-md text-on-surface transition hover:bg-surface-container-high"
            >
              Đăng xuất
            </button>
          </div>
        </div>
      </header>

      <main className="pb-unit-3xl pt-20">
        <div className="pointer-events-none fixed -top-24 left-1/4 -z-10 h-96 w-96 rounded-full bg-primary/10 blur-3xl" />
        <div className="pointer-events-none fixed right-0 top-1/2 -z-10 h-80 w-80 rounded-full bg-secondary-container/10 blur-3xl" />

        <div className="mx-auto max-w-7xl px-unit-lg py-unit-xl">
          <section className="mb-unit-xl text-center">
            <h1 className="text-headline-xl-mobile tracking-tight text-primary lg:text-headline-xl">
              Tạo minigame từ bài giảng của bạn
            </h1>
            <p className="mx-auto mt-unit-md max-w-2xl font-jakarta text-body-lg leading-relaxed text-on-surface-variant">
              Tải tệp PDF hoặc PPTX, chọn hình thức trò chơi và cấu hình phù hợp với lớp học.
            </p>
          </section>

          <section className="mx-auto mb-unit-3xl max-w-4xl rounded-3xl bg-surface-container-lowest p-unit-lg shadow-xl sm:p-unit-2xl">
            <ArtifactGenerationForm />
          </section>

          <section className="mx-auto grid max-w-5xl gap-unit-lg md:grid-cols-3">
            <button
              onClick={() => navigate('/artifacts')}
              className="rounded-2xl bg-primary-600 p-unit-lg text-left shadow-md transition hover:-translate-y-1 hover:bg-primary-700 hover:shadow-lg"
            >
              <h2 className="font-rubik text-headline-sm text-white">Bài giảng của tôi</h2>
              <p className="mt-unit-2xs font-jakarta text-body-sm text-white">Quản lý và chỉnh sửa các game đã tạo.</p>
            </button>
            <button
              onClick={() => navigate('/analytics')}
              className="rounded-2xl bg-primary-600 p-unit-lg text-left shadow-md transition hover:-translate-y-1 hover:bg-primary-700 hover:shadow-lg"
            >
              <h2 className="font-rubik text-headline-sm text-white">Thống kê và báo cáo</h2>
              <p className="mt-unit-2xs font-jakarta text-body-sm text-white">Xem hiệu quả học tập của lớp.</p>
            </button>
            <form onSubmit={handleJoinRoom} className="rounded-2xl bg-surface-container-lowest p-unit-lg shadow-md border-2 border-transparent hover:border-primary/30 transition-all">
              <h2 className="font-rubik text-headline-sm text-on-surface">Vào phòng chơi</h2>
              <label className="mt-unit-sm block">
                <span className="sr-only">Mã phòng</span>
                <input
                  type="text"
                  value={roomCode}
                  onChange={(event) => setRoomCode(event.target.value)}
                  placeholder="Nhập mã phòng"
                  className="w-full rounded-xl border border-outline-variant bg-surface-container-low px-unit-md py-unit-sm font-jakarta text-body-md text-on-surface outline-none transition placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </label>
              <button type="submit" className="mt-unit-sm font-rubik text-label-md text-primary transition hover:text-on-primary-fixed-variant">
                Vào phòng
              </button>
            </form>
          </section>
        </div>
      </main>
    </div>
  );
}
