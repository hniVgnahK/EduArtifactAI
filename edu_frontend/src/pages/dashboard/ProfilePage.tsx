import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import DashboardTopBar from '../../components/layout/DashboardTopBar';
import PersonalInfoSection from '../../components/profile/PersonalInfoSection';
import GoogleLinkSection from '../../components/profile/GoogleLinkSection';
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

  const rightContent = (
    <>
      <span className="hidden font-jakarta text-body-sm text-on-surface-variant sm:inline">{user?.username}</span>
      <button
        onClick={logout}
        className="rounded-xl bg-surface-container px-unit-md py-unit-xs font-rubik text-label-md text-on-surface transition hover:bg-surface-container-high"
      >
        Đăng xuất
      </button>
    </>
  );

  const gearIcon = (
    <svg className="w-7 h-7 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
    </svg>
  );

  return (
    <div className="min-h-screen bg-lavender font-jakarta">
      <DashboardTopBar
        title="Tài khoản"
        icon={gearIcon}
        onBackClick={() => navigate('/dashboard')}
        rightContent={rightContent}
      />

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
              {activeTab === 'info' && <><PersonalInfoSection /><GoogleLinkSection /></>}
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
