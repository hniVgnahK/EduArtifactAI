import { useState } from 'react';

interface CreateRoomModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (maxPlayers: number, timeLimitSeconds: number) => void;
  artifactTitle: string;
  isLoading?: boolean;
  estimatedSeconds?: number;
}

/**
 * CreateRoomModal - Modal cau hinh phong choi truoc khi tao.
 * Dung design tokens (font-rubik/font-jakarta, mau primary/secondary, Material Symbols)
 * theo he thong thiet ke trong docs/ui_reference/DESIGN.md de dong bo voi cac trang khac.
 */
export default function CreateRoomModal({
  isOpen,
  onClose,
  onConfirm,
  artifactTitle,
  isLoading = false,
  estimatedSeconds,
}: CreateRoomModalProps) {
  const [maxPlayers, setMaxPlayers] = useState<number>(30);
  const [timeLimitSeconds, setTimeLimitSeconds] = useState<number>(300);

  // Backend validation: maxPlayers 2-100, timeLimitSeconds 30-600

  if (!isOpen) return null;

  const handleConfirm = () => {
    onConfirm(maxPlayers, timeLimitSeconds);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-inverse-surface/60 backdrop-blur-sm p-4">
      <div className="bg-surface-container-lowest rounded-3xl shadow-2xl w-full max-w-md overflow-hidden">
        {/* Header */}
        <div className="p-unit-lg pb-unit-md relative">
          <button
            onClick={onClose}
            disabled={isLoading}
            aria-label="Dong modal"
            className="absolute top-unit-md right-unit-md w-9 h-9 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface-variant flex items-center justify-center transition-colors disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
          <h2 className="font-rubik text-headline-md text-on-surface pr-unit-2xl">Tạo phòng chơi mới</h2>
          <p className="mt-unit-2xs font-jakarta text-body-sm text-on-surface-variant truncate">{artifactTitle}</p>
        </div>

        {/* Content */}
        <div className="px-unit-lg pb-unit-lg space-y-unit-lg">
          {/* Max Players Slider */}
          <div>
            <div className="flex items-center justify-between mb-unit-sm">
              <label className="flex items-center gap-unit-xs font-rubik text-label-lg text-on-surface">
                <span className="material-symbols-outlined text-[20px] text-primary">group</span>
                Số người chơi tối đa
              </label>
              <span className="font-rubik text-headline-sm text-primary">{maxPlayers}</span>
            </div>
            <input
              type="range"
              min="2"
              max="100"
              step="1"
              value={maxPlayers}
              onChange={(e) => setMaxPlayers(Number(e.target.value))}
              className="w-full h-2 bg-surface-container-high rounded-full appearance-none cursor-pointer accent-primary"
              disabled={isLoading}
            />
            <div className="flex justify-between font-jakarta text-body-sm text-on-surface-variant mt-unit-2xs">
              <span>2</span>
              <span>100</span>
            </div>
          </div>

          {/* Time Limit Slider */}
          <div>
            <div className="flex items-center justify-between mb-unit-sm">
              <label className="flex items-center gap-unit-xs font-rubik text-label-lg text-on-surface">
                <span className="material-symbols-outlined text-[20px] text-secondary">timer</span>
                Thời gian giới hạn
              </label>
              <span className="font-rubik text-headline-sm text-secondary">{formatTime(timeLimitSeconds)}</span>
            </div>
            <input
              type="range"
              min="30"
              max="600"
              step="30"
              value={timeLimitSeconds}
              onChange={(e) => setTimeLimitSeconds(Number(e.target.value))}
              className="w-full h-2 bg-surface-container-high rounded-full appearance-none cursor-pointer accent-secondary"
              disabled={isLoading}
            />
            <div className="flex justify-between font-jakarta text-body-sm text-on-surface-variant mt-unit-2xs">
              <span>30s</span>
              <span>10 phút</span>
            </div>
          </div>
        </div>

        {estimatedSeconds && estimatedSeconds > timeLimitSeconds ? <p role="status" className="px-unit-lg pb-unit-md text-sm text-error">Bộ câu hỏi cần khoảng {estimatedSeconds}s, dài hơn giới hạn phòng {timeLimitSeconds}s. Một số câu có thể chưa được trả lời khi phòng kết thúc.</p> : null}
        {/* Footer Actions */}
        <div className="p-unit-lg bg-surface-container-low flex gap-unit-sm">
          <button
            onClick={onClose}
            disabled={isLoading}
            className="flex-1 px-unit-lg py-unit-sm text-on-surface bg-surface-container-lowest border-2 border-outline-variant rounded-xl font-rubik text-label-lg hover:bg-surface-container disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            Hủy
          </button>
          <button
            onClick={handleConfirm}
            disabled={isLoading}
            className="flex-1 px-unit-lg py-unit-sm bg-primary-container hover:bg-primary text-on-primary rounded-xl font-rubik text-label-lg shadow-[0_4px_0_#5a00c6] hover:-translate-y-0.5 hover:shadow-[0_5px_0_#5a00c6] active:translate-y-1 active:shadow-none disabled:opacity-50 disabled:cursor-not-allowed disabled:translate-y-0 disabled:shadow-none transition-all"
          >
            {isLoading ? 'Đang tạo...' : 'Tạo phòng'}
          </button>
        </div>
      </div>
    </div>
  );
}
