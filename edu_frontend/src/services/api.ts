import { newSubmissionId } from '../utils/submissionId';
import type { PlayerState, SubmitAnswer, FileDownload, TemplateSetting, AdminUser, AdminStatus } from '../types/gameSession';
import axios, { type AxiosInstance, type AxiosError } from 'axios';
import type {
  ApiResponse,
  AuthResponse,
  GameArtifact,
  GameArtifactList,
  GameRoom,
  JoinRoomRequest,
  JoinRoomResponse,
  Leaderboard,
  CreateRoomRequest,
  RoomQuestions,
  CrosswordDraft,
  RegenerateQuestionRequest,
  DashboardStats,
  GameSessionHistory,
  QuestionAnalysis,
  PagedResponse,
  SessionHistoryFilter,
  UserProfile,
  UpdateProfileRequest,
  ChangePasswordRequest,
  UserPreferences,
} from '../types';
import { getLogoutCallback } from '../context/AuthContext';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api';
const AI_REQUEST_TIMEOUT_MS = 140_000;

// Global toast callback - will be set by ToastContext
let showToastCallback: ((message: string, type?: 'success' | 'error' | 'info' | 'warning') => void) | null = null;

export function setToastCallback(
  callback: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void
) {
  showToastCallback = callback;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) { super(message); this.name = 'ApiError'; this.status = status; }
}

class ApiService {
  private client: AxiosInstance;
  private token: string | null = null;

  constructor() {
    this.client = axios.create({
      baseURL: API_BASE_URL,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
        // ✅ Bypass ngrok browser warning (important for API calls)
        'ngrok-skip-browser-warning': 'true',
      },
    });

    // Add request interceptor for auth token
    this.client.interceptors.request.use((config) => {
      if (this.token && !config.headers['X-Participant-Token']) {
        config.headers.set('Authorization', `Bearer ${this.token}`, false);
      }
      // ✅ Ensure ngrok bypass header is always present
      config.headers['ngrok-skip-browser-warning'] = 'true';
      return config;
    });

    // Add response interceptor for error handling
    this.client.interceptors.response.use(
      (response) => response,
      (error: AxiosError<ApiResponse<unknown>>) => {
        // Handle 401 Unauthorized - token expired or invalid
        if (error.response?.status === 401 && this.token
          && error.config?.headers?.get('Authorization') === `Bearer ${this.token}`) {
          // Call logout to clear auth state and local storage
          const logoutFn = getLogoutCallback();
          if (logoutFn) {
            logoutFn();
          }

          // Show toast notification
          if (showToastCallback) {
            showToastCallback('Phiên đăng nhập hết hạn, vui lòng đăng nhập lại', 'error');
          }

          // Redirect to login page
          // Use direct window navigation since we can't use useNavigate hook here
          window.location.href = '/login';
        }

        const aiTimedOut = error.config?.timeout === AI_REQUEST_TIMEOUT_MS
          && (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT' || error.response?.status === 504);
        const message = error.response?.data?.message || (aiTimedOut
          ? 'Đã quá thời gian chờ xử lý trò chơi. Vui lòng thử lại.'
          : error.message || 'An error occurred');
        console.error('API Error:', message);
        return Promise.reject(new ApiError(message, error.response?.status || 0));
      }
    );
  }

  setToken(token: string | null) {
    this.token = token;
  }

  // ============ Auth APIs ============
  async getSignupPolicy(): Promise<{ inviteRequired: boolean; googleClientId?: string | null; passwordResetEnabled?: boolean }> {
    const response = await this.client.get<ApiResponse<{ inviteRequired: boolean; googleClientId?: string | null; passwordResetEnabled?: boolean }>>('/auth/signup-policy', {
      headers: { Authorization: false },
    });
    return response.data.data;
  }

  async login(email: string, password: string): Promise<ApiResponse<AuthResponse>> {
    const response = await this.client.post<ApiResponse<AuthResponse>>('/auth/login', {
      email,
      password,
    }, { headers: { Authorization: false } });
    return response.data;
  }

  async register(
    username: string,
    email: string,
    password: string,
    inviteCode?: string
  ): Promise<ApiResponse<AuthResponse>> {
    const response = await this.client.post<ApiResponse<AuthResponse>>('/auth/register', {
      username,
      email,
      password,
      inviteCode,
    }, { headers: { Authorization: false } });
    return response.data;
  }

  async getGoogleChallenge(link: boolean): Promise<string> {
    const path = link ? '/users/google/challenge' : '/auth/google/challenge';
    const options = link ? undefined : { headers: { Authorization: false } };
    return (await this.client.post<ApiResponse<{ nonce: string }>>(path, {}, options)).data.data.nonce;
  }

  async loginWithGoogle(credential: string): Promise<AuthResponse> {
    return (await this.client.post<ApiResponse<AuthResponse>>('/auth/google', { credential },
      { headers: { Authorization: false } })).data.data;
  }

  async linkGoogle(credential: string, password: string): Promise<void> {
    await this.client.post('/users/google/link', { credential, password });
  }

  async requestPasswordReset(email: string): Promise<string> {
    return (await this.client.post<ApiResponse<null>>('/auth/password-reset/request', { email },
      { headers: { Authorization: false } })).data.message;
  }

  async confirmPasswordReset(token: string, password: string): Promise<void> {
    await this.client.post('/auth/password-reset/confirm', { token, password }, { headers: { Authorization: false } });
  }

  // ============ Artifact APIs ============
  async getMyArtifacts(): Promise<ApiResponse<GameArtifactList[]>> {
    const response = await this.client.get<ApiResponse<GameArtifactList[]>>('/artifacts');
    return response.data;
  }

  async getArtifactById(id: string): Promise<ApiResponse<GameArtifact>> {
    const response = await this.client.get<ApiResponse<GameArtifact>>(`/artifacts/${id}`);
    return response.data;
  }

  async generateArtifact(formData: FormData): Promise<ApiResponse<GameArtifact>> {
    const response = await this.client.post<ApiResponse<GameArtifact>>(
      '/artifacts/generate',
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        timeout: AI_REQUEST_TIMEOUT_MS,
      }
    );
    return response.data;
  }

  async updateArtifact(
    id: string,
    title: string,
    contentJson: string,
    crossword?: CrosswordDraft
  ): Promise<ApiResponse<GameArtifact>> {
    const response = await this.client.put<ApiResponse<GameArtifact>>(`/artifacts/${id}`, {
      title,
      contentJson,
      crossword,
    });
    return response.data;
  }

  async previewArtifact(id: string, title: string, contentJson: string, crossword?: CrosswordDraft): Promise<GameArtifact> {
    return (await this.client.post<ApiResponse<GameArtifact>>(`/artifacts/${id}/preview`, { title, contentJson, crossword }, { timeout: AI_REQUEST_TIMEOUT_MS })).data.data;
  }

  async deleteArtifact(id: string): Promise<ApiResponse<void>> {
    const response = await this.client.delete<ApiResponse<void>>(`/artifacts/${id}`);
    return response.data;
  }

  // Sinh lai 1 cau hoi cu the (Human-in-the-Loop Editor)
  async regenerateQuestion(
    id: string,
    questionIndex: number,
    request: RegenerateQuestionRequest
  ): Promise<ApiResponse<GameArtifact>> {
    const response = await this.client.post<ApiResponse<GameArtifact>>(
      `/artifacts/${id}/regenerate/${questionIndex}`,
      request,
      { timeout: AI_REQUEST_TIMEOUT_MS }
    );
    return response.data;
  }

  // ============ Game Room APIs ============
  async exportRoomResults(code: string): Promise<Blob> {
    return this.file(`/rooms/${code}/export`);
  }

  async createRoom(request: CreateRoomRequest): Promise<ApiResponse<GameRoom>> {
    const response = await this.client.post<ApiResponse<GameRoom>>('/rooms', request);
    return response.data;
  }

  async getRoomByCode(code: string): Promise<ApiResponse<GameRoom>> {
    const response = await this.client.get<ApiResponse<GameRoom>>(`/rooms/${code}`);
    return response.data;
  }

  async joinRoom(code: string, request: JoinRoomRequest): Promise<ApiResponse<JoinRoomResponse>> {
    const response = await this.client.post<ApiResponse<JoinRoomResponse>>(
      `/rooms/${code}/join`,
      request
    );
    return response.data;
  }

  async startGame(code: string): Promise<ApiResponse<GameRoom>> {
    const response = await this.client.post<ApiResponse<GameRoom>>(`/rooms/${code}/start`);
    return response.data;
  }

  async endGame(code: string): Promise<ApiResponse<GameRoom>> {
    const response = await this.client.post<ApiResponse<GameRoom>>(`/rooms/${code}/end`);
    return response.data;
  }

  async getLeaderboard(code: string): Promise<ApiResponse<Leaderboard>> {
    const response = await this.client.get<ApiResponse<Leaderboard>>(`/rooms/${code}/leaderboard`);
    return response.data;
  }

  // Lay noi dung game (cau hoi + cau hinh) - Guest access
  async getRoomQuestions(code: string): Promise<ApiResponse<RoomQuestions>> {
    const response = await this.client.get<ApiResponse<RoomQuestions>>(`/rooms/${code}/questions`);
    return response.data;
  }

  async getPlayerState(id: string, token: string): Promise<PlayerState> {
    return (await this.client.get<ApiResponse<PlayerState>>(`/rooms/participants/${id}/state`, { headers: { 'X-Participant-Token': token } })).data.data;
  }

  async submitAnswer(id: string, token: string, answer: SubmitAnswer): Promise<PlayerState> {
    return (await this.client.post<ApiResponse<PlayerState>>(`/rooms/participants/${id}/answers`, answer, { headers: { 'X-Participant-Token': token } })).data.data;
  }

  async saveCrosswordDraft(id: string, token: string, cells: Record<string,string>): Promise<PlayerState> {
    return (await this.client.put<ApiResponse<PlayerState>>(`/rooms/participants/${id}/draft`, { submissionId: newSubmissionId(), cells }, { headers: { 'X-Participant-Token': token } })).data.data;
  }

  async getTemplates(): Promise<TemplateSetting[]> { return (await this.client.get<ApiResponse<TemplateSetting[]>>('/templates')).data.data; }
  async getAdminUsers(search = '', page = 0): Promise<PagedResponse<AdminUser>> { return (await this.client.get<ApiResponse<PagedResponse<AdminUser>>>('/admin/users', { params: { search, page } })).data.data; }
  async updateAdminUser(user: AdminUser): Promise<AdminUser> { return (await this.client.put<ApiResponse<AdminUser>>(`/admin/users/${user.id}`, { enabled: user.enabled, role: user.role })).data.data; }
  async getAdminStatus(): Promise<AdminStatus> { return (await this.client.get<ApiResponse<AdminStatus>>('/admin/status')).data.data; }
  async updateTemplate(setting: TemplateSetting): Promise<TemplateSetting> { return (await this.client.put<ApiResponse<TemplateSetting>>('/admin/templates', setting)).data.data; }

  private async file(url: string): Promise<Blob> {
    const file = (await this.client.get<ApiResponse<FileDownload>>(url)).data.data;
    const bytes = Uint8Array.from(atob(file.contentBase64), c => c.charCodeAt(0));
    return new Blob([bytes], { type: file.contentType });
  }

  // ============ Analytics APIs ============
  async getDashboardStats(): Promise<ApiResponse<DashboardStats>> {
    const response = await this.client.get<ApiResponse<DashboardStats>>('/analytics/dashboard');
    return response.data;
  }

  async getSessionHistory(filter?: SessionHistoryFilter): Promise<ApiResponse<PagedResponse<GameSessionHistory>>> {
    const params = new URLSearchParams();
    if (filter?.page !== undefined) params.append('page', filter.page.toString());
    if (filter?.size !== undefined) params.append('size', filter.size.toString());
    if (filter?.gameType) params.append('gameType', filter.gameType);
    if (filter?.fromDate) params.append('fromDate', filter.fromDate);
    if (filter?.toDate) params.append('toDate', filter.toDate);

    const response = await this.client.get<ApiResponse<PagedResponse<GameSessionHistory>>>(
      `/analytics/sessions?${params.toString()}`
    );
    return response.data;
  }

  async getSessionTrend(): Promise<ApiResponse<GameSessionHistory[]>> {
    const response = await this.client.get<ApiResponse<GameSessionHistory[]>>('/analytics/sessions/trend');
    return response.data;
  }

  async getQuestionAnalysis(artifactId: string): Promise<ApiResponse<QuestionAnalysis[]>> {
    const response = await this.client.get<ApiResponse<QuestionAnalysis[]>>(
      `/analytics/artifacts/${artifactId}/questions`
    );
    return response.data;
  }

  async getQuestionAnalysisBySession(roomCode: string): Promise<ApiResponse<QuestionAnalysis[]>> {
    const response = await this.client.get<ApiResponse<QuestionAnalysis[]>>(
      `/analytics/sessions/${roomCode}/questions`
    );
    return response.data;
  }

  async exportArtifactAnalysis(id: string): Promise<Blob> { return this.file(`/analytics/artifacts/${id}/export/excel`); }
  async exportSessionAnalysis(code: string): Promise<Blob> { return this.file(`/analytics/sessions/${code}/export/excel`); }
  async exportSessionCsv(code: string, dataset: 'players' | 'questions'): Promise<Blob> { return this.file(`/analytics/sessions/${code}/export/csv?dataset=${dataset}`); }

  // ============ User Profile APIs ============
  async getUserProfile(): Promise<ApiResponse<UserProfile>> {
    const response = await this.client.get<ApiResponse<UserProfile>>('/users/profile');
    return response.data;
  }

  async updateProfile(request: UpdateProfileRequest): Promise<ApiResponse<UserProfile>> {
    const response = await this.client.put<ApiResponse<UserProfile>>('/users/profile', request);
    return response.data;
  }

  async changePassword(request: ChangePasswordRequest): Promise<ApiResponse<void>> {
    const response = await this.client.post<ApiResponse<void>>('/users/change-password', request);
    return response.data;
  }

  async getUserPreferences(): Promise<ApiResponse<UserPreferences>> {
    const response = await this.client.get<ApiResponse<UserPreferences>>('/users/preferences');
    return response.data;
  }

  async updateUserPreferences(preferences: UserPreferences): Promise<ApiResponse<UserPreferences>> {
    const response = await this.client.put<ApiResponse<UserPreferences>>('/users/preferences', preferences);
    return response.data;
  }

  async getRecentArtifacts(limit: number = 10): Promise<ApiResponse<GameArtifactList[]>> {
    const response = await this.client.get<ApiResponse<GameArtifactList[]>>('/artifacts');
    // Limit on frontend side (backend returns all artifacts)
    const limitedData = response.data.data.slice(0, limit);
    return { ...response.data, data: limitedData };
  }
}

export const apiService = new ApiService();
