import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiService } from '../../services/api';
import type { GameArtifactList } from '../../types';

export default function ArtifactListPage() {
  const navigate = useNavigate();
  const [artifacts, setArtifacts] = useState<GameArtifactList[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    loadArtifacts();
  }, []);

  const loadArtifacts = async () => {
    try {
      setIsLoading(true);
      const response = await apiService.getMyArtifacts();
      setArtifacts(response.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load artifacts');
    } finally {
      setIsLoading(false);
    }
  };

  const getArtifactTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      SPEED_QUIZ: 'Speed Quiz',
      MATCHING_PAIR: 'Matching Game',
      CROSSWORD: 'Crossword',
    };
    return labels[type] || type;
  };

  const getArtifactTypeColor = (type: string) => {
    const colors: Record<string, string> = {
      SPEED_QUIZ: 'bg-blue-100 text-blue-800',
      MATCHING_PAIR: 'bg-purple-100 text-purple-800',
      CROSSWORD: 'bg-green-100 text-green-800',
    };
    return colors[type] || 'bg-gray-100 text-gray-800';
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-4">
              <Link to="/" className="text-gray-600 hover:text-gray-900">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
              </Link>
              <h1 className="text-xl font-semibold text-gray-900">My Artifacts</h1>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => navigate('/artifacts/new')}
                className="inline-flex items-center gap-1 py-2 px-4 bg-primary-600 text-white text-sm font-medium rounded-lg hover:bg-primary-700 transition"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
                Upload New
              </button>
              <Link
                to="/"
                className="text-sm text-gray-600 hover:text-gray-900"
              >
                Back to Dashboard
              </Link>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {error && (
          <div className="mb-6 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
            {error}
          </div>
        )}

        {isLoading ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
          </div>
        ) : artifacts.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-xl shadow-sm">
            <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 13h6m-3-3v6m5 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <h3 className="mt-2 text-sm font-medium text-gray-900">No artifacts yet</h3>
            <p className="mt-1 text-sm text-gray-500">Get started by creating your first game.</p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {artifacts.map((artifact) => (
              <div
                key={artifact.id}
                className="bg-white rounded-xl shadow-sm hover:shadow-md transition p-6"
              >
                <div className="flex justify-between items-start mb-4">
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getArtifactTypeColor(artifact.artifactType)}`}>
                    {getArtifactTypeLabel(artifact.artifactType)}
                  </span>
                  <span className="text-xs text-gray-500">
                    {new Date(artifact.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <h3 className="text-lg font-medium text-gray-900 mb-1">{artifact.title}</h3>
                <p className="text-sm text-gray-500 mb-4">{artifact.lectureTitle}</p>
                <Link
                  to={`/artifacts/${artifact.id}`}
                  className="block w-full text-center py-2 px-4 bg-primary-600 text-white text-sm font-medium rounded-lg hover:bg-primary-700 transition"
                >
                  View & Edit
                </Link>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
