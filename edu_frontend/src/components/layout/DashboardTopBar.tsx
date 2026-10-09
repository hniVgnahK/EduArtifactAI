import { useNavigate } from 'react-router-dom';

interface DashboardTopBarProps {
  title: string;
  icon: React.ReactNode;
  onBackClick?: () => void;
  rightContent?: React.ReactNode;
}

export default function DashboardTopBar({
  title,
  icon,
  onBackClick,
  rightContent,
}: DashboardTopBarProps) {
  const navigate = useNavigate();

  const handleBackClick = () => {
    if (onBackClick) {
      onBackClick();
    } else {
      navigate('/dashboard');
    }
  };

  return (
    <header className="fixed top-0 z-50 w-full border-b border-surface-container bg-surface-container-lowest/90 backdrop-blur-xl shadow-sm">
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-unit-lg">
        <div className="flex items-center gap-unit-md">
          <button
            onClick={handleBackClick}
            className="rounded-xl bg-surface-container px-unit-sm py-unit-sm transition hover:bg-surface-container-high"
            title="Quay lại Dashboard"
          >
            <svg className="w-6 h-6 text-on-surface" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
          </button>
          <div className="inline-flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-primary-600 flex items-center justify-center shadow-lg">
              {icon}
            </div>
            <span className="text-3xl font-bold text-gray-900">{title}</span>
          </div>
        </div>
        {rightContent && (
          <div className="flex items-center gap-unit-md">
            {rightContent}
          </div>
        )}
      </div>
    </header>
  );
}
