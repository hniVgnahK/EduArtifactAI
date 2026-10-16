import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { ToastContainer } from './components/ToastContainer';
import { useInitializeToast } from './hooks/useInitializeToast';
import ErrorBoundary from './components/ErrorBoundary';
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import DashboardPage from './pages/dashboard/DashboardPage';
import ArtifactListPage from './pages/dashboard/ArtifactListPage';
import CreateArtifactPage from './pages/dashboard/CreateArtifactPage';
import ArtifactEditorPage from './pages/dashboard/ArtifactEditorPage';
import AnalyticsPage from './pages/dashboard/AnalyticsPage';
import ProfilePage from './pages/dashboard/ProfilePage';
import GameLobbyPage from './pages/game/GameLobbyPage';
import GamePlayPage from './pages/game/GamePlayPage';
import JoinGamePage from './pages/game/JoinGamePage';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();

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
      <Route path="/game/:code" element={<GameLobbyPage />} />
      <Route path="/game/:code/play" element={<GamePlayPage />} />

      {/* Protected Routes */}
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
            <AppRoutes />
            <ToastContainer />
          </AuthProvider>
        </ToastProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
