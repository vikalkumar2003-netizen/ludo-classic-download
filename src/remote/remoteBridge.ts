import {
  isSafeWebSocketUrl,
  type GodModeSetMessage,
  type LiveTokenAnimationEvent,
  type PairingCredentials,
  type PendingDiceSelectionMessage,
  type RemoteCommandAck,
  type RemoteConnectionStatus,
  type RemoteDiceRolledNotification,
  type RemoteGameSync,
  type SyncRequestMessage,
} from './remoteProtocol';

/**
 * Native Android Kotlin WebView bridge interfaces injected by MainActivity (Phone 1)
 * and ControllerActivity (Phone 2) when running inside the native Android APKs.
 */
interface NativeAndroidHostBridge {
  startLocalServer(pairingCode: string, token: string): string;
  stopLocalServer(): void;
  disconnectController(): void;
  sendToController(jsonPayload: string): void;
  getLocalWsUrl(): string;
}

interface NativeAndroidControllerBridge {
  connect(wsUrl: string, pairingCode: string, token: string): void;
  disconnect(): void;
  sendCommand(jsonPayload: string): void;
  setVolumeInterceptEnabled(enabled: boolean): void;
  openQrScanner(): void;
}

declare global {
  interface Window {
    AndroidHostBridge?: NativeAndroidHostBridge;
    AndroidControllerBridge?: NativeAndroidControllerBridge;
    __ludoNativeHost?: {
      onStatusChange: (status: RemoteConnectionStatus, detail?: string) => void;
      onDiceCommand: (rawJson: string) => void;
    };
    __ludoNativeController?: {
      onStatusChange: (status: RemoteConnectionStatus, detail?: string) => void;
      onMessage: (rawJson: string) => void;
      onVolumeUpPressed: () => void;
      onQrScanned: (rawPayload: string) => void;
    };
  }
}

export function isNativeAndroidHost(): boolean {
  return typeof window !== 'undefined' && Boolean(window.AndroidHostBridge);
}

export function isNativeAndroidController(): boolean {
  return typeof window !== 'undefined' && Boolean(window.AndroidControllerBridge);
}

export function getDefaultWebSocketUrl(): string {
  if (typeof window === 'undefined') return 'ws://localhost:3000/ws/remote-dice';
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws/remote-dice`;
}

export interface HostTransportCallbacks {
  onStatusChange: (status: RemoteConnectionStatus, detail?: string) => void;
  onPendingDiceSelect: (selection: PendingDiceSelectionMessage) => void;
  onGodModeSet?: (msg: GodModeSetMessage) => void;
  onSyncRequest?: () => void;
  onNativeWsUrl?: (wsUrl: string) => void;
}

/**
 * Phone 1 (Main Game) remote dice host transport.
 * Receives pending dice selections from Phone 2 and sends acks / dice-rolled confirmations back.
 */
export class RemoteDiceHostTransport {
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private pingTimer: number | null = null;
  private active = false;
  private credentials: PairingCredentials | null = null;
  private callbacks: HostTransportCallbacks;

  constructor(callbacks: HostTransportCallbacks) {
    this.callbacks = callbacks;
  }

  public start(credentials: PairingCredentials): void {
    this.stop();
    this.active = true;
    this.credentials = credentials;

    if (isNativeAndroidHost() && window.AndroidHostBridge) {
      window.__ludoNativeHost = {
        onStatusChange: (status, detail) => {
          if (!this.active) return;
          this.callbacks.onStatusChange(status, detail);
        },
        onDiceCommand: (rawJson) => {
          if (!this.active) return;
          try {
            const parsed = JSON.parse(rawJson) as Record<string, unknown>;
            if (parsed.type === 'pending_dice_select' || parsed.type === 'dice_command') {
              this.callbacks.onPendingDiceSelect({
                ...(parsed as unknown as PendingDiceSelectionMessage),
                type: 'pending_dice_select',
              });
            } else if (parsed.type === 'god_mode_set') {
              this.callbacks.onGodModeSet?.(parsed as unknown as GodModeSetMessage);
            } else if (parsed.type === 'sync_request') {
              this.callbacks.onSyncRequest?.();
            }
          } catch {
            // Ignore malformed native bridge payload
          }
        },
      };

      const localWsUrl = window.AndroidHostBridge.startLocalServer(
        credentials.pairingCode,
        credentials.token,
      );
      if (localWsUrl && isSafeWebSocketUrl(localWsUrl)) {
        this.callbacks.onNativeWsUrl?.(localWsUrl);
      }
      this.callbacks.onStatusChange('waiting', 'Local Android WebSocket server ready');
      return;
    }

    this.connectSocket();
  }

  private connectSocket(): void {
    if (!this.active || !this.credentials) return;
    this.clearTimers();

    const wsUrl = getDefaultWebSocketUrl();
    const ws = new WebSocket(wsUrl);
    this.ws = ws;

    ws.onopen = () => {
      if (!this.active || this.ws !== ws || !this.credentials) return;
      ws.send(
        JSON.stringify({
          type: 'host_register',
          pairingCode: this.credentials.pairingCode,
          token: this.credentials.token,
        }),
      );
      this.pingTimer = window.setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'ping' }));
        }
      }, 20000);
    };

    ws.onmessage = (event) => {
      if (!this.active || this.ws !== ws) return;
      try {
        const msg = JSON.parse(String(event.data)) as Record<string, unknown>;
        if (msg.type === 'host_registered') {
          this.callbacks.onStatusChange('waiting', 'Ready for Phone 2 to pair');
        } else if (msg.type === 'controller_connected') {
          this.callbacks.onStatusChange('connected', 'Phone 2 paired and active');
        } else if (msg.type === 'controller_disconnected') {
          this.callbacks.onStatusChange(
            'disconnected',
            typeof msg.reason === 'string' ? msg.reason : 'Controller disconnected',
          );
        } else if (msg.type === 'pairing_failed') {
          this.callbacks.onStatusChange(
            'pairing-failed',
            typeof msg.reason === 'string' ? msg.reason : 'Pairing registration failed',
          );
        } else if (msg.type === 'pending_dice_select' || msg.type === 'dice_command') {
          this.callbacks.onPendingDiceSelect({
            ...(msg as unknown as PendingDiceSelectionMessage),
            type: 'pending_dice_select',
          });
        } else if (msg.type === 'god_mode_set') {
          this.callbacks.onGodModeSet?.(msg as unknown as GodModeSetMessage);
        } else if (msg.type === 'sync_request') {
          this.callbacks.onSyncRequest?.();
        }
      } catch {
        // Ignore malformed server frame
      }
    };

    ws.onclose = () => {
      if (this.ws === ws) {
        this.ws = null;
      }
      this.clearTimers();
      if (!this.active) return;
      this.callbacks.onStatusChange('reconnecting', 'Reconnecting local session...');
      this.reconnectTimer = window.setTimeout(() => this.connectSocket(), 2000);
    };

    ws.onerror = () => {
      // onclose handles automatic reconnection
    };
  }

  public sendAck(ack: RemoteCommandAck): void {
    this.sendRaw(JSON.stringify(ack));
  }

  public sendDiceRolled(notification: RemoteDiceRolledNotification): void {
    this.sendRaw(JSON.stringify(notification));
  }

  public sendGameSync(sync: RemoteGameSync): void {
    this.sendRaw(JSON.stringify(sync));
  }

  public sendLiveTokenAnim(anim: LiveTokenAnimationEvent): void {
    this.sendRaw(JSON.stringify(anim));
  }

  private sendRaw(raw: string): void {
    if (!this.active) return;
    if (isNativeAndroidHost() && window.AndroidHostBridge) {
      window.AndroidHostBridge.sendToController(raw);
      return;
    }
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(raw);
    }
  }

  public disconnectController(): void {
    if (isNativeAndroidHost() && window.AndroidHostBridge) {
      window.AndroidHostBridge.disconnectController();
      this.callbacks.onStatusChange('disconnected', 'Controller disconnected');
      return;
    }
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'disconnect_controller' }));
    }
  }

  public stop(): void {
    this.active = false;
    this.clearTimers();
    if (isNativeAndroidHost() && window.AndroidHostBridge) {
      window.AndroidHostBridge.stopLocalServer();
      delete window.__ludoNativeHost;
    }
    if (this.ws) {
      const socket = this.ws;
      this.ws = null;
      socket.onclose = null;
      socket.onerror = null;
      socket.onmessage = null;
      socket.close();
    }
  }

  private clearTimers(): void {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }
}

export interface ControllerTransportCallbacks {
  onStatusChange: (status: RemoteConnectionStatus, detail?: string) => void;
  onAck: (ack: RemoteCommandAck) => void;
  onDiceRolled: (notification: RemoteDiceRolledNotification) => void;
  onGameSync: (sync: RemoteGameSync) => void;
  onLiveTokenAnim?: (anim: LiveTokenAnimationEvent) => void;
  onNativeVolumeUp?: () => void;
  onNativeQrScanned?: (rawPayload: string) => void;
}

/**
 * Phone 2 (Remote Controller) transport.
 * Sends preselected pending dice numbers to Phone 1 and listens for acks and actual roll completions.
 */
export class RemoteDiceControllerTransport {
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private pingTimer: number | null = null;
  private manualDisconnect = false;
  private credentials: PairingCredentials | null = null;
  private callbacks: ControllerTransportCallbacks;

  constructor(callbacks: ControllerTransportCallbacks) {
    this.callbacks = callbacks;

    if (typeof window !== 'undefined') {
      window.__ludoNativeController = {
        onStatusChange: (status, detail) => {
          this.callbacks.onStatusChange(status, detail);
        },
        onMessage: (rawJson) => {
          this.handleIncomingRaw(rawJson);
        },
        onVolumeUpPressed: () => {
          this.callbacks.onNativeVolumeUp?.();
        },
        onQrScanned: (rawPayload) => {
          this.callbacks.onNativeQrScanned?.(rawPayload);
        },
      };
    }
  }

  public connect(credentials: PairingCredentials): void {
    this.disconnectInternal(false);
    this.manualDisconnect = false;
    this.credentials = credentials;

    const targetWs =
      credentials.wsUrl && isSafeWebSocketUrl(credentials.wsUrl)
        ? credentials.wsUrl
        : getDefaultWebSocketUrl();

    this.callbacks.onStatusChange('waiting', 'Pairing with Phone 1...');

    if (isNativeAndroidController() && window.AndroidControllerBridge) {
      window.AndroidControllerBridge.connect(
        targetWs,
        credentials.pairingCode,
        credentials.token,
      );
      return;
    }

    this.openSocket(targetWs);
  }

  private openSocket(targetWs: string): void {
    if (this.manualDisconnect || !this.credentials) return;
    this.clearTimers();

    let ws: WebSocket;
    try {
      ws = new WebSocket(targetWs);
    } catch {
      this.callbacks.onStatusChange('pairing-failed', 'Invalid local host WebSocket address');
      return;
    }
    this.ws = ws;

    ws.onopen = () => {
      if (this.manualDisconnect || this.ws !== ws || !this.credentials) return;
      ws.send(
        JSON.stringify({
          type: 'controller_pair',
          pairingCode: this.credentials.pairingCode,
          token: this.credentials.token,
        }),
      );
      this.pingTimer = window.setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'ping' }));
        }
      }, 20000);
    };

    ws.onmessage = (event) => {
      if (this.ws !== ws) return;
      this.handleIncomingRaw(String(event.data));
    };

    ws.onclose = () => {
      if (this.ws === ws) {
        this.ws = null;
      }
      this.clearTimers();
      if (this.manualDisconnect || !this.credentials) return;
      this.callbacks.onStatusChange('reconnecting', 'Connection lost — retrying...');
      this.reconnectTimer = window.setTimeout(() => this.openSocket(targetWs), 2000);
    };

    ws.onerror = () => {
      // Handled in onclose
    };
  }

  private handleIncomingRaw(rawJson: string): void {
    try {
      const msg = JSON.parse(rawJson) as Record<string, unknown>;
      if (msg.type === 'paired') {
        this.setNativeVolumeIntercept(true);
        this.callbacks.onStatusChange('connected', 'Connected to Phone 1');
      } else if (msg.type === 'pairing_failed') {
        this.manualDisconnect = true;
        this.setNativeVolumeIntercept(false);
        this.callbacks.onStatusChange(
          'pairing-failed',
          typeof msg.reason === 'string' ? msg.reason : 'Pairing code or token rejected',
        );
        this.ws?.close();
      } else if (msg.type === 'peer_disconnected') {
        this.manualDisconnect = true;
        this.setNativeVolumeIntercept(false);
        this.callbacks.onStatusChange(
          'disconnected',
          typeof msg.reason === 'string' ? msg.reason : 'Disconnected from Phone 1',
        );
        this.ws?.close();
      } else if (msg.type === 'command_ack') {
        this.callbacks.onAck(msg as unknown as RemoteCommandAck);
      } else if (msg.type === 'dice_rolled') {
        this.callbacks.onDiceRolled(msg as unknown as RemoteDiceRolledNotification);
      } else if (msg.type === 'game_state_sync') {
        this.callbacks.onGameSync(msg as unknown as RemoteGameSync);
      } else if (msg.type === 'live_token_anim') {
        this.callbacks.onLiveTokenAnim?.(msg as unknown as LiveTokenAnimationEvent);
      }
    } catch {
      // Ignore malformed frame
    }
  }

  public sendPendingSelection(selection: PendingDiceSelectionMessage): boolean {
    const raw = JSON.stringify(selection);
    if (isNativeAndroidController() && window.AndroidControllerBridge) {
      window.AndroidControllerBridge.sendCommand(raw);
      return true;
    }
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(raw);
      return true;
    }
    return false;
  }

  public sendGodModeSet(msg: GodModeSetMessage): boolean {
    const raw = JSON.stringify(msg);
    if (isNativeAndroidController() && window.AndroidControllerBridge) {
      window.AndroidControllerBridge.sendCommand(raw);
      return true;
    }
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(raw);
      return true;
    }
    return false;
  }

  public requestFullSync(token: string): boolean {
    const msg: SyncRequestMessage = {
      type: 'sync_request',
      token,
      sentAt: Date.now(),
    };
    const raw = JSON.stringify(msg);
    if (isNativeAndroidController() && window.AndroidControllerBridge) {
      window.AndroidControllerBridge.sendCommand(raw);
      return true;
    }
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(raw);
      return true;
    }
    return false;
  }

  public setNativeVolumeIntercept(enabled: boolean): void {
    if (isNativeAndroidController() && window.AndroidControllerBridge) {
      window.AndroidControllerBridge.setVolumeInterceptEnabled(enabled);
    }
  }

  public requestNativeQrScan(): boolean {
    if (isNativeAndroidController() && window.AndroidControllerBridge) {
      window.AndroidControllerBridge.openQrScanner();
      return true;
    }
    return false;
  }

  public disconnect(): void {
    this.disconnectInternal(true);
  }

  private disconnectInternal(notifyPeer: boolean): void {
    this.manualDisconnect = true;
    this.clearTimers();
    this.setNativeVolumeIntercept(false);

    if (isNativeAndroidController() && window.AndroidControllerBridge) {
      window.AndroidControllerBridge.disconnect();
    } else if (this.ws) {
      const socket = this.ws;
      this.ws = null;
      if (notifyPeer && socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: 'disconnect_controller' }));
      }
      socket.onclose = null;
      socket.onerror = null;
      socket.onmessage = null;
      socket.close();
    }

    if (notifyPeer) {
      this.callbacks.onStatusChange('disconnected', 'Disconnected');
    }
  }

  public destroy(): void {
    this.disconnectInternal(false);
    if (typeof window !== 'undefined') {
      delete window.__ludoNativeController;
    }
  }

  private clearTimers(): void {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }
}
