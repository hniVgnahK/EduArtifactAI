import { useState, useEffect } from 'react';
import type { DashboardStats } from '../../types';
import { apiService } from '../../services/api';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';

const COLORS = ['#3B82F6', '#10B981', '#F59E0B'];

export default function StatsSection() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    try {
      setIsLoading(true);
      const response = await apiService.getDashboardStats();
      setStats(response.data);
    } catch (err: any) {
      setError(err.message || 'Không thể tải thống kê');
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-unit-3xl">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary-600 border-t-transparent"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl bg-red-50 px-unit-lg py-unit-md text-body-md text-red-600">
        {error}
      </div>
    );
  }

  if (!stats) return null;

  const gameTypeData = Object.entries(stats.gameTypeDistribution).map(([name, value]) => ({
    name: name === 'SPEED_QUIZ' ? 'Speed Quiz' : name === 'MATCHING' ? 'Matching' : 'Crossword',
    value,
  }));

  return (
    <div className="space-y-unit-xl">
      <div className="rounded-2xl bg-surface-container-lowest p-unit-xl shadow-md">
        <h2 className="font-rubik text-headline-md text-on-surface mb-unit-lg">Tổng quan</h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-unit-lg">
          <div className="rounded-xl bg-primary-50 p-unit-lg">
            <div className="text-display-sm font-rubik text-primary-700">{stats.totalGamesCreated}</div>
            <div className="font-jakarta text-body-md text-primary-600 mt-unit-2xs">Artifact đã tạo</div>
          </div>

          <div className="rounded-xl bg-green-50 p-unit-lg">
            <div className="text-display-sm font-rubik text-green-700">{stats.totalStudentsParticipated}</div>
            <div className="font-jakarta text-body-md text-green-600 mt-unit-2xs">Học sinh tham gia</div>
          </div>

          <div className="rounded-xl bg-orange-50 p-unit-lg">
            <div className="text-display-sm font-rubik text-orange-700">{stats.totalSessionsPlayed}</div>
            <div className="font-jakarta text-body-md text-orange-600 mt-unit-2xs">Phòng game</div>
          </div>
        </div>
      </div>

      {gameTypeData.length > 0 && (
        <div className="rounded-2xl bg-surface-container-lowest p-unit-xl shadow-md">
          <h2 className="font-rubik text-headline-md text-on-surface mb-unit-lg">Phân bố loại game</h2>
          
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={gameTypeData}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={({ name, percent }) => `${name} ${((percent || 0) * 100).toFixed(0)}%`}
                outerRadius={100}
                fill="#8884d8"
                dataKey="value"
              >
                {gameTypeData.map((_, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
