import type { Leaderboard } from '../../types';

interface LeaderboardComponentProps {
  leaderboard: Leaderboard;
  currentParticipantName?: string;
}

/**
 * Bang xep hang cuoi game, highlight participant hien tai.
 */
export default function LeaderboardComponent({
  leaderboard,
  currentParticipantName,
}: LeaderboardComponentProps) {
  const rankings = leaderboard.rankings || [];

  const getRankStyle = (rank: number): string => {
    if (rank === 1) return 'bg-gradient-to-r from-yellow-400 to-yellow-600 text-white';
    if (rank === 2) return 'bg-gradient-to-r from-gray-300 to-gray-500 text-white';
    if (rank === 3) return 'bg-gradient-to-r from-orange-400 to-orange-600 text-white';
    return 'bg-white text-gray-900';
  };

  const getRankIcon = (rank: number): string => {
    if (rank === 1) return '🥇';
    if (rank === 2) return '🥈';
    if (rank === 3) return '🥉';
    return `#${rank}`;
  };

  return (
    <div className="bg-white rounded-2xl shadow-xl p-6 max-w-2xl w-full mx-auto">
      <div className="text-center mb-6">
        <h2 className="text-3xl font-bold text-gray-900 mb-2">Leaderboard</h2>
        <p className="text-sm text-gray-500">
          Room <span className="font-mono font-bold text-primary-600">{leaderboard.roomCode}</span>
        </p>
      </div>

      {rankings.length === 0 ? (
        <div className="text-center py-12 text-gray-500">
          <p>No participants yet.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {rankings.map((participant) => {
            const isCurrentUser = participant.playerName === currentParticipantName;
            return (
              <div
                key={participant.id}
                className={`flex items-center justify-between p-4 rounded-lg border-2 transition ${
                  isCurrentUser
                    ? 'border-primary-500 ring-2 ring-primary-200'
                    : 'border-gray-200'
                } ${getRankStyle(participant.rank || 0)}`}
              >
                <div className="flex items-center gap-4">
                  <div
                    className={`w-12 h-12 rounded-full flex items-center justify-center font-bold text-lg ${
                      (participant.rank || 0) <= 3
                        ? 'bg-white/20'
                        : 'bg-gray-100 text-gray-700'
                    }`}
                  >
                    {getRankIcon(participant.rank || 0)}
                  </div>
                  <div>
                    <p className="font-semibold text-lg flex items-center gap-2">
                      {participant.playerName}
                      {isCurrentUser && (
                        <span className="text-xs bg-primary-500 text-white px-2 py-0.5 rounded-full">
                          You
                        </span>
                      )}
                    </p>
                    <p className="text-sm opacity-80">
                      Streak: <span className="font-bold">{participant.streak}</span>
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-bold tabular-nums">{participant.score}</p>
                  <p className="text-xs opacity-80 uppercase">points</p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}