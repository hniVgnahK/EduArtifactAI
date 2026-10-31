import { getParticipant } from '../utils/participantSession';

export interface WebSocketEvent { eventType: string; data: Record<string, unknown> }
type Callback = (data: any) => void;
const BASE = import.meta.env.VITE_WS_BASE_URL || 'ws://localhost:8080';

class WebSocketService {
  private socket: WebSocket | null = null;
  private room: string | null = null;
  private handlers = new Map<string, Set<Callback>>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private attempts = 0;
  private reconnect = false;

  connect(roomCode: string) {
    const room = roomCode.toUpperCase();
    if (this.room === room && this.socket && this.socket.readyState <= WebSocket.OPEN) return;
    this.disconnect(); this.room = room; this.reconnect = true;
    const socket = new WebSocket(`${BASE}/ws/game`); this.socket = socket;
    socket.onopen = () => {
      if (this.socket !== socket) return;
      this.attempts = 0;
      const participant = getParticipant(room);
      socket.send(JSON.stringify({ action: 'subscribe', roomCode: room,
        ...(participant ? { participantId: participant.participantId, participantToken: participant.participantToken } : { authToken: localStorage.getItem('eduartifact_token') }) }));
    };
    socket.onmessage = message => { if (this.socket !== socket) return; try { const event = JSON.parse(message.data) as WebSocketEvent; if (event.eventType === 'error') { this.reconnect = false; socket.close(); } this.emit(event.eventType, event.data); } catch { this.emit('error', { message: 'Sự kiện không hợp lệ' }); } };
    socket.onclose = () => {
      if (this.socket !== socket) return;
      this.socket = null; this.emit('disconnected', {});
      if (this.reconnect && this.attempts < 5) {
        const delay = Math.min(10000, 1000 * 2 ** this.attempts++);
        this.timer = setTimeout(() => { this.timer = null; if (this.reconnect && this.room) this.connect(this.room); }, delay);
      }
    };
    socket.onerror = () => this.emit('connection_error', {});
  }
  disconnect() {
    this.reconnect = false;
    if (this.timer) { clearTimeout(this.timer); this.timer = null; }
    const socket = this.socket; this.socket = null; socket?.close(); this.room = null;
  }
  on(type: string, callback: Callback) { if (!this.handlers.has(type)) this.handlers.set(type, new Set()); this.handlers.get(type)!.add(callback); }
  off(type: string, callback: Callback) { const handlers = this.handlers.get(type); handlers?.delete(callback); if (!handlers?.size) this.handlers.delete(type); }
  private emit(type: string, data: unknown) { this.handlers.get(type)?.forEach(callback => { try { callback(data); } catch { /* A view listener must not prevent the other listeners from receiving updates. */ } }); }
  isConnected() { return this.socket?.readyState === WebSocket.OPEN; }
  getState() { return this.socket ? ['CONNECTING', 'OPEN', 'CLOSING', 'CLOSED'][this.socket.readyState] : 'DISCONNECTED'; }
}
export const websocketService = new WebSocketService();
export default WebSocketService;
