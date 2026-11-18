// API Response Types - Mapping from Java Backend
export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  timestamp: string;
}

// Auth Types
export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  username: string;
  email: string;
  password: string;
  confirmPassword?: string;
}

export interface AuthResponse {
  token: string;
  userId: string;
  email: string;
  username: string;
  role: string;
  message?: string;
}

// Game Artifact Types
export interface GameArtifact {
  id: string;
  title: string;
  artifactType: string;
  contentJson: string;
  lectureTitle?: string;
  sourceFormat?: 'DOCX' | 'PDF' | 'PPTX' | null;
  createdAt: string;
  updatedAt?: string;
}

export interface GameArtifactList {
  id: string;
  title: string;
  artifactType: string;
  lectureTitle: string;
  createdAt: string;
}

export interface CreateArtifactRequest {
  file: File;
  title: string;
  numQuestions?: number;
  timePerQuestion?: number;
  difficulty?: string;
  language?: string;
  focusArea?: string;
}

// Game Room Types
export interface ParticipantInfo {
  id: string;
  playerName: string;
  joinedAt?: string;
}

export interface GameRoom {
  id: string;
  roomCode: string;
  status: 'WAITING' | 'PLAYING' | 'FINISHED';
  artifactTitle: string;
  artifactType: string;
  participantCount: number;
  maxPlayers?: number;
  timeLimitSeconds?: number;
  hostUserId?: string;
  participants?: ParticipantInfo[];
}

export interface CreateRoomRequest {
  artifactId: string;
  maxPlayers?: number;
  timeLimitSeconds?: number;
}

export interface JoinRoomRequest {
  playerName: string;
}

export interface JoinRoomResponse {
  participantToken: string;
  participantId: string;
  playerName: string;
  roomCode: string;
  artifactTitle: string;
  artifactType: string;
}

export interface ParticipantScore {
  serverVerified?: boolean;
  id: string;
  playerName: string;
  score: number;
  streak: number;
  rank?: number;
  submissionTime?: string;
  timeSpent?: number;
}

export interface Leaderboard {
  roomCode: string;
  rankings: ParticipantScore[];
}

// Room Questions - Noi dung game (cau hoi + cau hinh) cho student dang choi
export interface RoomQuestions {
  roomCode: string;
  artifactTitle: string;
  artifactType: string;
  contentJson: string;
}

// Answer detail - dung de tracking cau tra loi cho Question Analysis
export interface AnswerDetail {
  questionIndex: number;
  selectedAnswer?: number | null; // chi dung cho Speed Quiz, null cho Matching/Crossword
  isCorrect: boolean;
}

// Score update payload
export interface ScoreUpdateRequest {
  scoreIncrease: number;
  newStreak: number;
  timeSpent?: number;
  answers?: AnswerDetail[];
}

// Speed Quiz Question Structure
export interface SpeedQuizQuestion {
  source_refs?: number[];
  cognitive_level?: string;
  question: string;
  options: string[];
  answer_index: number;
}

export interface SpeedQuizGame {
  title: string;
  timePerQuestion: number;
  questions: SpeedQuizQuestion[];
}

// Matching Game Structure
export interface MatchingPair {
  source_refs?: number[];
  id: number;
  term: string;
  definition: string;
}

export interface MatchingGame {
  title: string;
  time_limit_seconds: number;
  pairs: MatchingPair[];
}

export interface CrosswordDraftEntry {
  source_refs?: number[];
  answer: string;
  clue: string;
}

export interface CrosswordCell {
  row: number;
  col: number;
  letter: string;
  clue_id?: number | null;
  is_start: boolean;
}

export interface CrosswordClue extends CrosswordDraftEntry {
  id: number;
  direction: 'ACROSS' | 'DOWN';
  number: number;
  start_row: number;
  start_col: number;
}

export interface CrosswordContent {
  size: 10 | 12 | 15;
  grid: CrosswordCell[];
  clues: CrosswordClue[];
}

export interface CrosswordDraft {
  size: number;
  entries: CrosswordDraftEntry[];
}

export interface RegenerateQuestionRequest {
  draftContentJson?: string;
  questionContext?: string;
  difficulty?: string;
  language?: string;
  crossword?: CrosswordDraft;
}

// Analytics Types
export interface DashboardStats {
  totalGamesCreated: number;
  totalSessionsPlayed: number;
  totalStudentsParticipated: number;
  averageScore: number;
  gameTypeDistribution: Record<string, number>;
  averageScoreByGameType: Record<string, number>; // Diem TB rieng theo tung loai game
}

// Paged response wrapper (Spring Data Page)
export interface PagedResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number; // current page index (0-based)
  size: number;
}

// Filter cho session history
export interface SessionHistoryFilter {
  page?: number;
  size?: number;
  gameType?: string;
  fromDate?: string; // yyyy-MM-dd
  toDate?: string;
}

export interface GameSessionHistory {
  hasEnded: boolean;
  legacy: boolean;
  contentVersion: string | null;
  roomCode: string;
  artifactId: string;
  artifactTitle: string;
  gameType: string;
  createdAt: string;
  participantCount: number;
  averageScore: number;
  hasStarted: boolean;
}

export interface QuestionAnalysis {
  contentVersion: string;
  unanswered: number;
  totalParticipants: number;
  legacy: boolean;
  questionIndex: number;
  questionText: string;
  correctRate: number | null;
  incorrectRate?: number | null;
  correctAnswers?: number;
  incorrectAnswers?: number;
  answerBreakdown?: { label: string; count: number; correct: boolean }[] | null;
  totalAnswers: number;
  answerDistribution: Record<string, number>;
}

// User Profile Types
export interface UserProfile {
  googleLinked?: boolean;
  hasLocalPassword?: boolean;
  userId: string;
  username: string;
  email: string;
  role: string;
}

export interface UpdateProfileRequest {
  username: string;
  email: string;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

export interface UserPreferences {
  defaultDifficulty: 'easy' | 'medium' | 'hard';
  defaultNumQuestions: number;
  defaultLanguage: 'vi' | 'en';
}
