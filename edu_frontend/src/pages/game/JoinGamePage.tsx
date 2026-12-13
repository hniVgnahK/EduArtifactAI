import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export default function JoinGamePage() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const showPin = useLocation().state?.showPin === true;
  const [pin, setPin] = useState('');

  useEffect(() => {
    if (isAuthenticated && !showPin) {
      navigate('/dashboard');
    }
  }, [isAuthenticated, navigate, showPin]);

  const handleJoin = () => {
    if (pin.length === 6) {
      navigate(`/game/${pin}`);
    }
  };

  const handlePinChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6).toUpperCase();
    setPin(value);
  };

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && pin.length === 6) {
      handleJoin();
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-lavender-50 via-lavender-100 to-lavender-200">
      {/* Header */}
      <header className="p-6 flex justify-between items-center max-w-7xl mx-auto">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-primary-600 rounded-xl flex items-center justify-center shadow-lg">
            <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 4a2 2 0 114 0v1a1 1 0 001 1h3a1 1 0 011 1v3a1 1 0 01-1 1h-1a2 2 0 100 4h1a1 1 0 011 1v3a1 1 0 01-1 1h-3a1 1 0 01-1-1v-1a2 2 0 10-4 0v1a1 1 0 01-1 1H7a1 1 0 01-1-1v-3a1 1 0 00-1-1H4a2 2 0 110-4h1a1 1 0 001-1V7a1 1 0 011-1h3a1 1 0 001-1V4z" />
            </svg>
          </div>
          <span className="text-2xl font-bold text-gray-900">EduArtifact</span>
        </div>
        <div className="flex gap-3">
          {isAuthenticated ? (
            <button
              onClick={() => navigate('/dashboard')}
              className="px-6 py-2 text-primary-600 hover:bg-primary-50 rounded-lg font-semibold transition-colors"
            >
              Bảng điều khiển
            </button>
          ) : (
            <>
              <button
                onClick={() => navigate('/login')}
                className="px-6 py-2 text-primary-600 hover:bg-primary-50 rounded-lg font-semibold transition-colors"
              >
                Đăng nhập
              </button>
              <button
                onClick={() => navigate('/register')}
                className="px-6 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 font-semibold transition-colors shadow-md"
              >
                Đăng ký
              </button>
            </>
          )}
        </div>
      </header>

      {/* Main content */}
      <div className="flex flex-col items-center justify-center px-4" style={{ marginTop: '10vh' }}>
        <div className="text-center mb-12">
          <h1 className="text-5xl md:text-6xl font-bold text-gray-900 mb-4">
            Nhập mã PIN
          </h1>
          <p className="text-xl text-gray-600">
            Để tham gia phòng chơi (nhập chữ hoặc số)
          </p>
        </div>
        
        <div className="bg-white rounded-2xl shadow-xl p-8 w-full max-w-md border border-gray-200">
          <input
            type="text"
            maxLength={6}
            value={pin}
            onChange={handlePinChange}
            onKeyPress={handleKeyPress}
            className="w-full text-3xl md:text-5xl font-mono text-center border-2 border-gray-300 rounded-xl p-3 md:p-4 tracking-wide md:tracking-widest focus:border-primary-600 focus:ring-4 focus:ring-primary-600/20 focus:outline-none transition-all text-gray-900"
            placeholder="______"
            autoFocus
          />
          <button
            onClick={handleJoin}
            disabled={pin.length !== 6}
            className="w-full mt-6 py-4 bg-primary-600 text-white rounded-xl font-bold text-lg hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md hover:shadow-lg disabled:hover:shadow-md"
          >
            Tham gia
          </button>
        </div>

        {/* Info section */}
        <div className="mt-16 text-center max-w-2xl">
          <p className="text-gray-600 mb-6">
            Người tạo trò chơi sẽ cung cấp mã PIN 6 ký tự (chữ hoặc số) để bạn tham gia
          </p>
          <div className="flex flex-wrap justify-center gap-4 text-sm text-gray-500">
            <div className="flex items-center gap-2">
              <svg className="w-5 h-5 text-primary-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>Miễn phí</span>
            </div>
            <div className="flex items-center gap-2">
              <svg className="w-5 h-5 text-primary-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
              <span>Tương tác realtime</span>
            </div>
            <div className="flex items-center gap-2">
              <svg className="w-5 h-5 text-primary-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>Học vui mỗi ngày</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
