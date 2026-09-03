/**
 * WebSocket Service for Real-time Game Events
 * 
 * Connects to Spring Boot WebSocket endpoint at /ws/game
 * Handles room subscription, event broadcasting, and auto-reconnection
 */

export interface WebSocketEvent {
  eventType: string;
  data: Record<string, any>;
}

type EventCallback = (data: any) => void;

const WS_BASE_URL = import.meta.env.VITE_WS_BASE_URL || 'ws://localhost:8080';
const WS_ENDPOINT = '/ws/game';
const RECONNECT_DELAY_MS = 3000;
const MAX_RECONNECT_ATTEMPTS = 5;

class WebSocketService {
  private socket: WebSocket | null = null;
  private roomCode: string | null = null;
  private eventHandlers: Map<string, EventCallback[]> = new Map();
  private reconnectAttempts = 0;
  private shouldReconnect = true;
  private reconnectTimer: number | null = null;
  private isConnecting = false;

  /**
   * Connect to WebSocket server and subscribe to a room
   */
  connect(roomCode: string): void {
    if (this.isConnecting || (this.socket && this.socket.readyState === WebSocket.OPEN)) {
      console.log('[WebSocket] Already connected or connecting');
      return;
    }

    this.roomCode = roomCode;
    this.shouldReconnect = true;
    this.isConnecting = true;

    try {
      const wsUrl = `${WS_BASE_URL}${WS_ENDPOINT}`;
      console.log(`[WebSocket] Connecting to ${wsUrl}...`);
      
      this.socket = new WebSocket(wsUrl);

      this.socket.onopen = () => {
        console.log('[WebSocket] Connected successfully');
        this.isConnecting = false;
        this.reconnectAttempts = 0;
        
        // Subscribe to room
        if (this.roomCode) {
          this.subscribe(this.roomCode);
        }
        
        // Trigger connected event
        this.triggerEvent('connected', { roomCode: this.roomCode });
      };

      this.socket.onmessage = (event: MessageEvent) => {
        this.handleMessage(event);
      };

      this.socket.onerror = (error) => {
        console.error('[WebSocket] Error:', error);
        this.isConnecting = false;
      };

      this.socket.onclose = (event) => {
        console.log(`[WebSocket] Connection closed (code: ${event.code})`);
        this.isConnecting = false;
        this.socket = null;

        // Trigger disconnected event
        this.triggerEvent('disconnected', { code: event.code });

        // Auto-reconnect if needed
        if (this.shouldReconnect && this.reconnectAttempts < MAX_RECONNECT_ATTEMPTS) {
          this.scheduleReconnect();
        } else if (this.reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
          console.error('[WebSocket] Max reconnection attempts reached');
          this.triggerEvent('connection_failed', { 
            message: 'Failed to reconnect after multiple attempts' 
          });
        }
      };
    } catch (error) {
      console.error('[WebSocket] Connection failed:', error);
      this.isConnecting = false;
      this.scheduleReconnect();
    }
  }

  /**
   * Subscribe to room events
   */
  private subscribe(roomCode: string): void {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
      console.warn('[WebSocket] Cannot subscribe - socket not open');
      return;
    }

    const message = {
      action: 'subscribe',
      roomCode: roomCode,
    };

    this.send(JSON.stringify(message));
    console.log(`[WebSocket] Subscribed to room ${roomCode}`);
    
    // Trigger subscribed event
    this.triggerEvent('subscribed', { roomCode });
  }

  /**
   * Unsubscribe from current room
   */
  private unsubscribe(): void {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN || !this.roomCode) {
      return;
    }

    const message = {
      action: 'unsubscribe',
      roomCode: this.roomCode,
    };

    this.send(JSON.stringify(message));
    console.log(`[WebSocket] Unsubscribed from room ${this.roomCode}`);
  }

  /**
   * Disconnect from WebSocket
   */
  disconnect(): void {
    console.log('[WebSocket] Disconnecting...');
    this.shouldReconnect = false;

    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    this.unsubscribe();

    if (this.socket) {
      this.socket.close();
      this.socket = null;
    }

    this.roomCode = null;
    this.eventHandlers.clear();
  }

  /**
   * Register event handler
   */
  on(eventType: string, callback: EventCallback): void {
    if (!this.eventHandlers.has(eventType)) {
      this.eventHandlers.set(eventType, []);
    }
    this.eventHandlers.get(eventType)!.push(callback);
  }

  /**
   * Unregister event handler
   */
  off(eventType: string, callback: EventCallback): void {
    const handlers = this.eventHandlers.get(eventType);
    if (handlers) {
      const index = handlers.indexOf(callback);
      if (index > -1) {
        handlers.splice(index, 1);
      }
    }
  }

  /**
   * Send raw message to WebSocket
   */
  private send(message: string): void {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.socket.send(message);
    } else {
      console.warn('[WebSocket] Cannot send - socket not open');
    }
  }

  /**
   * Handle incoming WebSocket messages
   */
  private handleMessage(event: MessageEvent): void {
    try {
      const wsEvent: WebSocketEvent = JSON.parse(event.data);
      console.log('[WebSocket] Received event:', wsEvent.eventType, wsEvent.data);

      this.triggerEvent(wsEvent.eventType, wsEvent.data);
    } catch (error) {
      console.error('[WebSocket] Failed to parse message:', error);
    }
  }

  /**
   * Trigger registered event handlers
   */
  private triggerEvent(eventType: string, data: any): void {
    const handlers = this.eventHandlers.get(eventType);
    if (handlers) {
      handlers.forEach((callback) => {
        try {
          callback(data);
        } catch (error) {
          console.error(`[WebSocket] Error in ${eventType} handler:`, error);
        }
      });
    }
  }

  /**
   * Schedule reconnection attempt
   */
  private scheduleReconnect(): void {
    if (this.reconnectTimer !== null) {
      return;
    }

    this.reconnectAttempts++;
    const delay = RECONNECT_DELAY_MS * this.reconnectAttempts;

    console.log(
      `[WebSocket] Scheduling reconnect ${this.reconnectAttempts}/${MAX_RECONNECT_ATTEMPTS} in ${delay}ms`
    );

    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      if (this.roomCode && this.shouldReconnect) {
        this.connect(this.roomCode);
      }
    }, delay);
  }

  /**
   * Check if WebSocket is connected
   */
  isConnected(): boolean {
    return this.socket !== null && this.socket.readyState === WebSocket.OPEN;
  }

  /**
   * Get current connection state
   */
  getState(): string {
    if (!this.socket) return 'DISCONNECTED';
    
    switch (this.socket.readyState) {
      case WebSocket.CONNECTING:
        return 'CONNECTING';
      case WebSocket.OPEN:
        return 'OPEN';
      case WebSocket.CLOSING:
        return 'CLOSING';
      case WebSocket.CLOSED:
        return 'CLOSED';
      default:
        return 'UNKNOWN';
    }
  }
}

// Export singleton instance
export const websocketService = new WebSocketService();

// Export class for testing
export default WebSocketService;
