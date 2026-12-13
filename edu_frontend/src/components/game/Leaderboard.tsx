import type { Leaderboard } from '../../types';

interface LeaderboardComponentProps {
  leaderboard: Leaderboard;
  currentParticipantName?: string;
  currentParticipantId?: string;
}

/**
 * Leaderboard redesigned - Kahoot/Quizizz style
 * - Bright backgrounds, dark text
 * - Top 3 with medals
 * - Display: Name - Score (big) - Time (MM:SS format)
 * - No streak display
 */
export default function LeaderboardComponent({
  leaderboard,
  currentParticipantName,
  currentParticipantId,
}: LeaderboardComponentProps) {
  const rankings = leaderboard.rankings || [];
  const top3 = rankings.slice(0, 3);
  const rest = rankings.slice(3);

  // Format time from seconds to MM:SS
  const formatTime = (timeSpent?: number) => {
    if (timeSpent == null) return '-';
    const minutes = Math.floor(timeSpent / 60);
    const seconds = timeSpent % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  const medals = ['🥇', '🥈', '🥉'];
  const bgColors = [
    'bg-yellow-50 border-yellow-400',
    'bg-gray-100 border-gray-400',
    'bg-orange-50 border-orange-400'
  ];

  return (
    <div className="bg-white rounded-3xl shadow-xl p-8 max-w-2xl w-full mx-auto">
      {/* Header */}
      <div className="text-center mb-8">
        <h2 className="text-3xl font-bold text-gray-900 mb-2">
          Bảng Xếp Hạng 🏆
        </h2>
        {rankings.some(item => item.serverVerified === false) && <p className="text-xs text-on-surface-variant">Có dữ liệu lịch sử chưa được server xác minh.</p>}
        <p className="text-gray-600">Room Code: <span className="font-mono font-bold">{leaderboard.roomCode}</span></p>
      </div>

      {rankings.length === 0 ? (
        <div className="text-center py-12 text-gray-400">
          <p className="text-lg">Chưa có người chơi nào.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Top 3 Podium */}
          {top3.length > 0 && (
            <div className="space-y-3 mb-6">
              {top3.map((participant, idx) => {
                const isCurrentUser = currentParticipantId ? participant.id === currentParticipantId : participant.playerName === currentParticipantName;
                
                return (
                  <div
                    key={participant.id}
                    className={`
                      p-6 rounded-xl border-2 ${bgColors[idx]}
                      ${isCurrentUser ? 'ring-4 ring-blue-400' : ''}
                      transition-all hover:shadow-lg
                    `}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <span className="text-5xl">{medals[idx]}</span>
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <p className="text-xl font-bold text-gray-900">
                              {participant.playerName}
                            </p>
                            {isCurrentUser && (
                              <span className="px-2 py-1 bg-blue-500 text-white text-xs rounded-full">
                                Bạn
                              </span>
                            )}
                          </div>
                          <p className="text-sm text-gray-600">
                            <span className="font-bold text-lg text-gray-900">{participant.score}</span> điểm
                            {participant.timeSpent != null && (
                              <span className="ml-2">• {formatTime(participant.timeSpent)}</span>
                            )}
                          </p>
                        </div>
                      </div>
                      <span className="text-4xl font-bold text-gray-900">
                        #{participant.rank}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Rest of rankings (4+) */}
          {rest.length > 0 && (
            <div className="space-y-2">
              <div className="border-t border-gray-200 pt-4"></div>
              {rest.map((participant) => {
                const isCurrentUser = currentParticipantId ? participant.id === currentParticipantId : participant.playerName === currentParticipantName;
                
                return (
                  <div
                    key={participant.id}
                    className={`
                      flex items-center justify-between p-4 rounded-lg
                      ${isCurrentUser 
                        ? 'bg-blue-50 border-2 border-blue-400' 
                        : 'bg-gray-50 border border-gray-200 hover:bg-gray-100'}
                      transition-all
                    `}
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-bold text-gray-700 w-8">
                        #{participant.rank}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className={`text-gray-900 ${isCurrentUser ? 'font-semibold' : ''}`}>
                          {participant.playerName}
                        </span>
                        {isCurrentUser && (
                          <span className="px-2 py-1 bg-blue-500 text-white text-xs rounded-full">
                            Bạn
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="font-bold text-gray-900">
                        {participant.score}
                      </span>
                      {participant.timeSpent != null && (
                        <span className="text-sm text-gray-500 w-16 text-right">
                          {formatTime(participant.timeSpent)}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}