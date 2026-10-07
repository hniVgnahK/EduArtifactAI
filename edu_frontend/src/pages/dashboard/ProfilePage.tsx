import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import PersonalInfoSection from '../../components/profile/PersonalInfoSection';
import ChangePasswordSection from '../../components/profile/ChangePasswordSection';
import StatsSection from '../../components/profile/StatsSection';
import AISettingsSection from '../../components/profile/AISettingsSection';
import ActivityHistorySection from '../../components/profile/ActivityHistorySection';

type TabType = 'info' | 'password' | 'stats' | 'ai-settings' | 'history';

export default function ProfilePage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<TabType>('info');

  const tabs = [
    { id: 'info' as TabType, label: 'Thông tin cá nhân', icon: '👤' },
    { id: 'password' as TabType, label: 'Đổi mật khẩu', icon: '🔒' },
    { id: 'stats' as TabType, label: 'Thống kê', icon: '📊' },
    { id: 'ai-settings' as TabType, label: 'Cài đặt AI', icon: '⚙️' },
    { id: 'history' as TabType, label: 'Lịch sử hoạt động', icon: '📜' },
  ];

  return (
    <div className="min-h-screen bg-lavender font-jakarta">
      <header className="fixed top-0 z-50 w-full border-b border-surface-container bg-surface-container-lowest/90 backdrop-blur-xl shadow-sm">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-unit-lg">
          <div className="flex items-center gap-unit-md">
            <button
              onClick={() => navigate('/dashboard')}
              className="rounded-xl bg-surface-container px-unit-sm py-unit-sm transition hover:bg-surface-container-high"
              title="Quay lại Dashboard"
            >
              <svg className="w-6 h-6 text-on-surface" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
            </button>
            <div className="inline-flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-primary-600 flex items-center justify-center shadow-lg">
                <svg className="w-7 h-7 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 4a2 2 0 114 0v1a1 1 0 001 1h3a1 1 0 011 1v3a1 1 0 01-1 1h-1a2 2 0 100 4h1a1 1 0 011 1v3a1 1 0 01-1 1h-3a1 1 0 01-1-1v-1a2 2 0 10-4 0v1a1 1 0 01-1 1H7a1 1 0 01-1-1v-3a1 1 0 00-1-1H4a2 2 0 110-4h1a1 1 0 001-1V7a1 1 0 011-1h3a1 1 0 001-1V4z" />
                </svg>
              </div>
              <span className="text-3xl font-bold text-gray-900">Tài khoản</span>
            </div>
          </div>
          <div className="flex items-center gap-unit-md">
            <span className="hidden font-jakarta text-body-sm text-on-surface-variant sm:inline">{user?.username}</span>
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
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-unit-lg">
            {/* Sidebar */}
            <aside className="lg:col-span-1">
              <div className="rounded-2xl bg-surface-container-lowest p-unit-lg shadow-md sticky top-24">
                <nav className="space-y-unit-2xs">
                  {tabs.map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`w-full flex items-center gap-unit-sm px-unit-md py-unit-sm rounded-xl font-jakarta text-label-lg text-left transition ${
                        activeTab === tab.id
                          ? 'bg-primary-600 text-white'
                          : 'text-on-surface hover:bg-surface-container'
                      }`}
                    >
                      <span className="text-xl">{tab.icon}</span>
                      <span>{tab.label}</span>
                    </button>
                  ))}
                </nav>
              </div>
            </aside>

            {/* Content */}
            <div className="lg:col-span-3">
              {activeTab === 'info' && <PersonalInfoSection />}
              {activeTab === 'password' && <ChangePasswordSection />}
              {activeTab === 'stats' && <StatsSection />}
              {activeTab === 'ai-settings' && <AISettingsSection />}
              {activeTab === 'history' && <ActivityHistorySection />}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
