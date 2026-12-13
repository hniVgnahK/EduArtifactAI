import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { ToastContainer } from './components/ToastContainer';
import { useInitializeToast } from './hooks/useInitializeToast';
import ErrorBoundary from './components/ErrorBoundary';
const LoginPage = lazy(() => import('./pages/auth/LoginPage'));
const RegisterPage = lazy(() => import('./pages/auth/RegisterPage'));
const PasswordRecoveryPage = lazy(() => import('./pages/auth/PasswordRecoveryPage'));
const DashboardPage = lazy(() => import('./pages/dashboard/DashboardPage'));
const ArtifactListPage = lazy(() => import('./pages/dashboard/ArtifactListPage'));
const CreateArtifactPage = lazy(() => import('./pages/dashboard/CreateArtifactPage'));
const ArtifactEditorPage = lazy(() => import('./pages/dashboard/ArtifactEditorPage'));
const AnalyticsPage = lazy(() => import('./pages/dashboard/AnalyticsPage'));
const ProfilePage = lazy(() => import('./pages/dashboard/ProfilePage'));
const GameLobbyPage = lazy(() => import('./pages/game/GameLobbyPage'));
const GamePlayPage = lazy(() => import('./pages/game/GamePlayPage'));
const GameAwardsPage = lazy(() => import('./pages/game/GameAwardsPage'));
const JoinGamePage = lazy(() => import('./pages/game/JoinGamePage'));

const AdminPage = lazy(() => import('./pages/dashboard/AdminPage'));

function ProtectedRoute({ children, admin = false }: { children: React.ReactNode; admin?: boolean }) {
  const { isAuthenticated, isLoading, user } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-white via-blue-50 to-purple-50">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-600 border-t-transparent"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (admin && user?.role !== 'ADMIN') return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

function AppRoutes() {
  // Initialize toast callback for API service to use
  useInitializeToast();

  return (
    <Routes>
      {/* Public Routes */}
      <Route path="/" element={<JoinGamePage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot-password" element={<PasswordRecoveryPage key="request" />} />
      <Route path="/reset-password" element={<PasswordRecoveryPage key="reset" reset />} />
      <Route path="/game/:code" element={<GameLobbyPage />} />
      <Route path="/game/:code/play" element={<GamePlayPage />} />

      {/* Protected Routes */}
      <Route path="/game/:code/awards" element={<ProtectedRoute><GameAwardsPage /></ProtectedRoute>} />
      <Route path="/admin" element={<ProtectedRoute admin><AdminPage /></ProtectedRoute>} />
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <DashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/artifacts"
        element={
          <ProtectedRoute>
            <ArtifactListPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/artifacts/new"
        element={
          <ProtectedRoute>
            <CreateArtifactPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/artifacts/:id"
        element={
          <ProtectedRoute>
            <ArtifactEditorPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/analytics"
        element={
          <ProtectedRoute>
            <AnalyticsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/profile"
        element={
          <ProtectedRoute>
            <ProfilePage />
          </ProtectedRoute>
        }
      />
    </Routes>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <ToastProvider>
          <AuthProvider>
            <Suspense fallback={<div role="status" className="p-8">Đang tải…</div>}><AppRoutes /></Suspense>
            <ToastContainer />
          </AuthProvider>
        </ToastProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
