import Badge from '../ui/Badge';
import type { Leaderboard } from '../../types';

interface LeaderboardComponentProps {
  leaderboard: Leaderboard;
  currentParticipantName?: string;
}

/**
 * Bang xep hang cuoi game, highlight participant hien tai.
 * Top 3: Podium cards với gold/silver/bronze gradients
 * Rest: Simple list
 */
export default function LeaderboardComponent({
  leaderboard,
  currentParticipantName,
}: LeaderboardComponentProps) {
  const rankings = leaderboard.rankings || [];
  const top3 = rankings.slice(0, 3);
  const rest = rankings.slice(3);

  return (
    <div className="bg-surface-container-lowest rounded-3xl shadow-xl p-unit-xl max-w-2xl w-full mx-auto font-jakarta">
      {/* Header */}
      <div className="text-center mb-unit-xl">
        <h2 className="font-rubik text-headline-lg text-on-surface mb-unit-xs">
          Bảng Xếp Hạng 🏆
        </h2>
        <Badge variant="primary" size="sm">
          <span className="material-symbols-outlined text-[14px]">tag</span>
          <span className="font-mono">{leaderboard.roomCode}</span>
        </Badge>
      </div>

      {rankings.length === 0 ? (
        <div className="text-center py-12 text-on-surface-variant">
          <span className="material-symbols-outlined text-[48px] mb-unit-sm opacity-50">
            person_off
          </span>
          <p className="text-body-md">Chưa có người chơi nào.</p>
        </div>
      ) : (
        <div className="space-y-unit-lg">
          {/* Top 3 Podium Cards */}
          {top3.length > 0 && (
            <div className="grid grid-cols-1 gap-unit-md mb-unit-xl">
              {top3.map((participant, idx) => {
                const isCurrentUser = participant.playerName === currentParticipantName;
                const gradients = [
                  'bg-gradient-to-br from-[#F59E0B] to-[#D97706]', // Gold
                  'bg-gradient-to-br from-[#06B6D4] to-[#0891B2]', // Silver-cyan
                  'bg-gradient-to-br from-[#F97316] to-[#EA580C]', // Bronze
                ];
                
                return (
                  <div
                    key={participant.id}
                    className={`
                      relative p-unit-lg rounded-2xl text-white shadow-xl
                      ${gradients[idx]}
                      ${idx === 0 ? 'scale-105' : ''}
                      ${isCurrentUser ? 'ring-4 ring-white' : ''}
                    `}
                  >
                    {/* Crown for 1st place */}
                    {idx === 0 && (
                      <div className="absolute -top-6 left-1/2 -translate-x-1/2 text-5xl animate-bounce">
                        👑
                      </div>
                    )}
                    
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-unit-sm">
                        {/* Rank badge */}
                        <div className="w-14 h-14 rounded-full bg-white/20 flex items-center justify-center">
                          <span className="font-rubik text-headline-lg font-extrabold">
                            {participant.rank}
                          </span>
                        </div>
                        
                        {/* Player info */}
                        <div>
                          <div className="flex items-center gap-unit-xs mb-unit-2xs">
                            <p className="font-rubik text-headline-sm">
                              {participant.playerName}
                            </p>
                            {isCurrentUser && (
                              <Badge variant="neutral" size="sm">
                                Bạn
                              </Badge>
                            )}
                          </div>
                          <div className="flex items-center gap-unit-xs text-white/90">
                            <span className="material-symbols-outlined text-[16px]">local_fire_department</span>
                            <span className="font-jakarta text-body-sm">
                              {participant.streak} streak
                            </span>
                          </div>
                        </div>
                      </div>
                      
                      {/* Score */}
                      <div className="text-right">
                        <p className="font-rubik text-headline-xl font-extrabold tabular-nums">
                          {participant.score}
                        </p>
                        <p className="text-body-sm opacity-90 uppercase tracking-wide">
                          điểm
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Rest of rankings (4+) */}
          {rest.length > 0 && (
            <div className="space-y-unit-sm">
              {rest.map((participant) => {
                const isCurrentUser = participant.playerName === currentParticipantName;
                
                return (
                  <div
                    key={participant.id}
                    className={`
                      flex items-center justify-between p-unit-md rounded-xl
                      transition-all
                      ${isCurrentUser
                        ? 'bg-primary-fixed border-2 border-primary'
                        : 'bg-surface-container-low hover:bg-surface-container'}
                    `}
                  >
                    <div className="flex items-center gap-unit-sm">
                      {/* Rank number */}
                      <span className="font-rubik text-label-lg text-outline w-8 text-center">
                        #{participant.rank}
                      </span>
                      
                      {/* Player name */}
                      <div className="flex items-center gap-unit-xs">
                        <span className={`font-jakarta text-body-md ${
                          isCurrentUser ? 'text-on-primary-container font-semibold' : 'text-on-surface'
                        }`}>
                          {participant.playerName}
                        </span>
                        {isCurrentUser && (
                          <Badge variant="primary" size="sm">
                            Bạn
                          </Badge>
                        )}
                      </div>
                      
                      {/* Streak */}
                      {participant.streak > 0 && (
                        <span className="text-body-sm text-on-surface-variant">
                          🔥 {participant.streak}
                        </span>
                      )}
                    </div>
                    
                    {/* Score */}
                    <span className={`font-rubik text-label-lg tabular-nums ${
                      isCurrentUser ? 'text-primary' : 'text-on-surface'
                    }`}>
                      {participant.score}
                    </span>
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