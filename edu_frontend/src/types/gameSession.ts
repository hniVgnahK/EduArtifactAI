export interface PlayerContent {
  question?: { question: string; options: string[] };
  timePerQuestion?: number;
  durationSeconds?: number;
  terms?: { id: string; text: string }[];
  definitions?: { id: string; text: string }[];
  size?: number;
  grid?: { row: number; col: number; is_start?: boolean; clue_id?: number | null }[];
  clues?: { id: number; number: number; clue: string; direction: 'ACROSS' | 'DOWN'; start_row: number; start_col: number; length: number }[];
}

export interface PlayerState {
  participantId: string;
  title: string;
  artifactType: string;
  roomCode: string;
  roomStatus: 'WAITING' | 'PLAYING' | 'FINISHED';
  completed: boolean;
  score: number;
  streak: number;
  currentIndex: number;
  totalItems: number;
  serverNow: string;
  deadline: string | null;
  availableAt: string | null;
  content: PlayerContent;
  progress: { cells?: Record<string, string>; matchedCount?: number };
  lastCorrect: boolean | null;
}

export interface SubmitAnswer {
  submissionId: string;
  questionIndex?: number;
  selectedAnswer?: number;
  termId?: string;
  definitionId?: string;
  cells?: Record<string, string>;
  finish?: boolean;
}

export interface TemplateSetting {
  artifactType: string;
  enabled: boolean;
  defaultCount: number;
  defaultSeconds: number;
}

export interface AdminUser { id: string; username: string; email: string; role: 'ADMIN' | 'EDUCATOR'; enabled: boolean }
export interface AdminStatus { users: number; artifacts: number; rooms: number; activeRooms: number; databaseAvailable: boolean; aiAvailable: boolean; ai: { keyConfigured?: boolean; model?: string; requests?: number; failures?: number; averageGenerationMs?: number } }

export interface FileDownload { fileName: string; contentType: string; contentBase64: string }

export interface GameDraft {
  questions?: import('./index').SpeedQuizQuestion[];
  pairs?: import('./index').MatchingPair[];
  size?: number;
  grid?: import('./index').CrosswordCell[];
  clues?: import('./index').CrosswordClue[];
  timePerQuestion?: number;
  durationSeconds?: number;
  time_limit_seconds?: number;
}

export interface GamePreview { title: string; artifactType: string; source: GameDraft }
