import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import Button3D from '../../components/ui/Button3D';
import Badge from '../../components/ui/Badge';

export default function DashboardPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [roomCode, setRoomCode] = useState('');

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Navigate to create page with file
      navigate('/artifacts/new');
    }
  };

  const handleJoinRoom = (e: React.FormEvent) => {
    e.preventDefault();
    if (roomCode.trim()) {
      navigate(`/game/${roomCode.trim().toUpperCase()}`);
    }
  };

  return (
    <div className="min-h-screen bg-surface font-jakarta">
      {/* Header */}
      <header className="fixed top-0 w-full z-50 bg-surface-container-lowest/90 backdrop-blur-xl shadow-sm border-b border-surface-container">
        <div className="h-20 max-w-7xl mx-auto px-unit-lg flex items-center justify-between">
          <div className="flex items-center gap-unit-sm">
            <div className="w-11 h-11 rounded-2xl bg-primary flex items-center justify-center shadow-3d-sm shadow-primary-dark">
              <span className="material-symbols-outlined text-on-primary text-[26px]">sports_esports</span>
            </div>
            <div className="flex flex-col leading-tight">
              <span className="font-rubik text-xl font-bold text-primary tracking-tight">EduArtifact</span>
              <span className="font-rubik text-xs font-extrabold uppercase tracking-wider text-secondary">Play Arena</span>
            </div>
          </div>
          
          <div className="flex items-center gap-unit-sm">
            <Badge variant="neutral" size="sm">
              <span className="material-symbols-outlined text-[16px]">person</span>
              {user?.username}
            </Badge>
            <button
              onClick={logout}
              className="px-unit-md py-unit-xs rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface-variant text-label-md font-rubik font-bold transition"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="pt-20 pb-unit-3xl">
        {/* Ambient Background Blobs */}
        <div className="fixed -top-24 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-3xl pointer-events-none -z-10"></div>
        <div className="fixed top-1/2 -right-24 w-80 h-80 bg-secondary-container/20 rounded-full blur-3xl pointer-events-none -z-10"></div>

        <div className="max-w-7xl mx-auto px-unit-lg py-unit-xl">
          {/* Hero Section */}
          <div className="text-center mb-unit-2xl">
            <Badge variant="primary" size="md" icon={<span>✨</span>}>
              AI Engine v3.5 • Hỗ trợ PDF, PowerPoint & YouTube
            </Badge>
            
            <h1 className="font-rubik text-headline-xl-mobile lg:text-headline-xl text-on-surface tracking-tight mt-unit-md mb-unit-md">
              Tạo trò chơi lớp học chỉ trong <span className="text-primary underline decoration-secondary-container decoration-wavy decoration-2">1 nốt nhạc!</span> 🪄✨
            </h1>
            
            <p className="font-jakarta text-body-lg text-on-surface-variant max-w-2xl mx-auto leading-relaxed">
              Thả file bài giảng (PDF, PPTX) hoặc dán đường link — AI biến thành Mini-Game tương tác cực vui cho học sinh sau 10 giây!
            </p>

            {/* Quick Metrics */}
            <div className="flex flex-wrap items-center justify-center gap-unit-md mt-unit-lg">
              <Badge variant="neutral" icon={<span>🔥</span>}>32,450+ Phòng game đã mở</Badge>
              <Badge variant="neutral" icon={<span>⚡</span>}>Chấm điểm & Thống kê Tức thì</Badge>
              <Badge variant="neutral" icon={<span>🎒</span>}>Không cần cài đặt App</Badge>
            </div>
          </div>

          {/* Big Upload Box */}
          <div className="w-full max-w-4xl mx-auto bg-surface-container-lowest rounded-3xl p-unit-2xl shadow-xl mb-unit-3xl">
            <div className="bg-surface-container-low hover:bg-surface-container rounded-3xl p-unit-xl flex flex-col items-center justify-center text-center transition-all cursor-pointer group">
              <div className="w-20 h-20 rounded-full bg-primary-container text-on-primary flex items-center justify-center mb-unit-md shadow-3d-md shadow-primary-dark group-hover:-translate-y-1 transition-transform">
                <span className="material-symbols-outlined text-[40px] animate-bounce" style={{animationDuration: '2.2s'}}>rocket_launch</span>
              </div>
              
              <p className="font-rubik text-headline-md text-on-surface mb-unit-xs">
                Kéo thả bài giảng hoặc slide vào đây!
              </p>
              <p className="font-jakarta text-body-sm text-on-surface-variant mb-unit-lg max-w-md">
                Hệ thống tự phân tích cấu trúc kiến thức, tạo tự động bộ câu hỏi trắc nghiệm kèm giải thích chi tiết.
              </p>
              
              <input
                type="file"
                accept=".pdf,.pptx,.ppt"
                onChange={handleFileUpload}
                className="hidden"
                id="fileUpload"
              />
              <label htmlFor="fileUpload" className="cursor-pointer inline-block">
                <div>
                  <Button3D variant="primary" size="lg">
                    <span className="material-symbols-outlined text-[22px]">upload_file</span>
                    📂 Chọn file Slide / Bài giảng (.PDF, .PPTX)
                  </Button3D>
                </div>
              </label>
            </div>

            {/* Or divider */}
            <div className="flex items-center gap-unit-md my-unit-lg">
              <div className="flex-1 h-0.5 bg-surface-container-high rounded-full"></div>
              <span className="font-rubik text-label-sm uppercase text-outline tracking-wider">hoặc sử dụng liên kết</span>
              <div className="flex-1 h-0.5 bg-surface-container-high rounded-full"></div>
            </div>

            {/* Link input */}
            <div className="flex flex-col sm:flex-row gap-unit-xs bg-surface-container-low p-unit-xs rounded-2xl">
              <input
                type="text"
                id="promptInput"
                placeholder="Dán chủ đề bất kỳ, tóm tắt bài học hoặc đường link YouTube..."
                className="flex-1 px-unit-md py-unit-sm bg-surface-container-lowest rounded-xl outline-none font-jakarta text-body-md text-on-surface placeholder:text-outline"
              />
              <Button3D variant="secondary">
                <span className="material-symbols-outlined text-[20px]">auto_awesome</span>
                Tạo Game AI
              </Button3D>
            </div>

            {/* Quick One-Click Sample Pills */}
            <div className="flex flex-wrap items-center gap-unit-xs mt-unit-md text-on-surface-variant font-body-sm text-body-sm">
              <span className="font-label-md text-label-md text-on-surface">💡 Ý tưởng nhanh:</span>
              <button
                type="button"
                onClick={() => {
                  const input = document.getElementById('promptInput') as HTMLInputElement;
                  if (input) input.value = 'Mạng máy tính & Mô hình OSI, TCP/IP';
                }}
                className="inline-flex items-center gap-unit-2xs px-unit-md py-unit-2xs rounded-full bg-secondary-fixed text-on-secondary-fixed hover:bg-secondary-fixed-dim font-label-md text-label-md shadow-[0_2px_0_#ffb0cd] transition-all cursor-pointer"
              >
                <span>⚡ Thử mẫu: Mạng máy tính & TCP/IP</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const input = document.getElementById('promptInput') as HTMLInputElement;
                  if (input) input.value = 'Hệ Mặt Trời & Các Hành Tinh Khoa Học Lớp 6';
                }}
                className="inline-flex items-center gap-unit-2xs px-unit-md py-unit-2xs rounded-full bg-surface-container hover:bg-surface-container-high text-on-surface font-label-md text-label-md transition-all cursor-pointer"
              >
                <span>🪐 Hệ Mặt Trời & Vũ Trụ</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const input = document.getElementById('promptInput') as HTMLInputElement;
                  if (input) input.value = 'Từ vựng Tiếng Anh IELTS: Môi Trường';
                }}
                className="inline-flex items-center gap-unit-2xs px-unit-md py-unit-2xs rounded-full bg-surface-container hover:bg-surface-container-high text-on-surface font-label-md text-label-md transition-all cursor-pointer"
              >
                <span>🇬🇧 English Vocabulary</span>
              </button>
            </div>
          </div>

          {/* Quick Actions Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-unit-lg max-w-5xl mx-auto">
            <button
              onClick={() => navigate('/artifacts')}
              className="bg-surface-container-lowest hover:bg-surface-container-low rounded-2xl p-unit-lg text-left transition-all shadow-md hover:shadow-lg hover:-translate-y-1"
            >
              <div className="w-12 h-12 rounded-xl bg-primary-fixed text-primary flex items-center justify-center mb-unit-sm">
                <span className="material-symbols-outlined text-[24px]">folder_open</span>
              </div>
              <h3 className="font-rubik text-headline-sm text-on-surface mb-unit-2xs">Bài giảng của tôi</h3>
              <p className="font-jakarta text-body-sm text-on-surface-variant">Quản lý và chỉnh sửa game đã tạo</p>
            </button>

            <button
              onClick={() => navigate('/analytics')}
              className="bg-surface-container-lowest hover:bg-surface-container-low rounded-2xl p-unit-lg text-left transition-all shadow-md hover:shadow-lg hover:-translate-y-1"
            >
              <div className="w-12 h-12 rounded-xl bg-tertiary-fixed text-tertiary flex items-center justify-center mb-unit-sm">
                <span className="material-symbols-outlined text-[24px]">analytics</span>
              </div>
              <h3 className="font-rubik text-headline-sm text-on-surface mb-unit-2xs">Thống kê & Báo cáo</h3>
              <p className="font-jakarta text-body-sm text-on-surface-variant">Xem hiệu quả học tập lớp</p>
            </button>

            <form onSubmit={handleJoinRoom} className="bg-surface-container-lowest rounded-2xl p-unit-lg">
              <div className="w-12 h-12 rounded-xl bg-secondary-fixed text-secondary flex items-center justify-center mb-unit-sm">
                <span className="material-symbols-outlined text-[24px]">login</span>
              </div>
              <h3 className="font-rubik text-headline-sm text-on-surface mb-unit-xs">Vào phòng chơi</h3>
              <input
                type="text"
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value)}
                placeholder="Nhập mã PIN..."
                className="w-full px-unit-md py-unit-sm bg-surface-container-low rounded-xl outline-none font-jakarta text-body-md text-on-surface placeholder:text-outline border-2 border-transparent focus:border-primary"
              />
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}
