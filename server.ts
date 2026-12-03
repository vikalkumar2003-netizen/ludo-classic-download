import crypto from 'node:crypto';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT ?? 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

interface PairingRoom {
  pairingCode: string;
  token: string;
  hostWs: WebSocket;
  controllerWs: WebSocket | null;
  seenCommandIds: Set<string>;
  createdAt: number;
}

const roomsByCode = new Map<string, PairingRoom>();
const socketMeta = new WeakMap<WebSocket, { role: 'host' | 'controller'; pairingCode: string }>();

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length || bufA.length === 0) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function sendJson(ws: WebSocket | null | undefined, payload: Record<string, unknown>): void {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  ws.send(JSON.stringify(payload));
}

function getLocalIpv4Addresses(): string[] {
  const interfaces = os.networkInterfaces();
  const addresses: string[] = [];
  for (const entries of Object.values(interfaces)) {
    if (!entries) continue;
    for (const info of entries) {
      if (info.family === 'IPv4' && !info.internal) {
        const ip = info.address;
        if (
          ip.startsWith('192.168.') ||
          ip.startsWith('10.') ||
          /^172\.(1[6-9]|2\d|3[0-1])\./.test(ip)
        ) {
          addresses.push(ip);
        }
      }
    }
  }
  return addresses;
}

function detachSocket(ws: WebSocket): void {
  const meta = socketMeta.get(ws);
  if (!meta) return;
  socketMeta.delete(ws);

  const room = roomsByCode.get(meta.pairingCode);
  if (!room) return;

  if (meta.role === 'host' && room.hostWs === ws) {
    if (room.controllerWs && room.controllerWs.readyState === WebSocket.OPEN) {
      sendJson(room.controllerWs, {
        type: 'peer_disconnected',
        reason: 'Main game closed remote session',
      });
    }
    roomsByCode.delete(meta.pairingCode);
  } else if (meta.role === 'controller' && room.controllerWs === ws) {
    room.controllerWs = null;
    sendJson(room.hostWs, {
      type: 'controller_disconnected',
      reason: 'Controller disconnected',
    });
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '32kb' }));

  // Returns local Wi-Fi / hotspot IPv4 interfaces so Phone 1 can show LAN URLs offline
  app.get('/api/local-network', (_req, res) => {
    const ips = getLocalIpv4Addresses();
    res.json({
      port: PORT,
      addresses: ips,
      primaryAddress: ips[0] ?? null,
    });
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, remoteRooms: roomsByCode.size });
  });

  if (IS_PROD) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });

  httpServer.on('upgrade', (request, socket, head) => {
    const urlPath = (request.url ?? '').split('?')[0];
    if (urlPath === '/ws/remote-dice') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
      return;
    }
    // Let other upgrade requests close cleanly (HMR is disabled in preview)
    socket.destroy();
  });

  wss.on('connection', (ws) => {
    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw.toString('utf8')) as Record<string, unknown>;
      } catch {
        sendJson(ws, { type: 'error', reason: 'Invalid JSON payload' });
        return;
      }

      const type = msg.type;

      if (type === 'ping') {
        sendJson(ws, { type: 'pong', ts: Date.now() });
        return;
      }

      if (type === 'host_register') {
        const pairingCode =
          typeof msg.pairingCode === 'string'
            ? msg.pairingCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '')
            : '';
        const token = typeof msg.token === 'string' ? msg.token.trim() : '';

        if (pairingCode.length < 4 || pairingCode.length > 8 || token.length < 8) {
          sendJson(ws, { type: 'pairing_failed', reason: 'Invalid host credentials' });
          return;
        }

        // Detach any prior session owned by this socket
        detachSocket(ws);

        // If code already existed with an older host socket, notify and replace
        const existing = roomsByCode.get(pairingCode);
        if (existing && existing.hostWs !== ws) {
          sendJson(existing.controllerWs, {
            type: 'peer_disconnected',
            reason: 'Pairing code regenerated',
          });
        }

        const room: PairingRoom = {
          pairingCode,
          token,
          hostWs: ws,
          controllerWs: null,
          seenCommandIds: new Set<string>(),
          createdAt: Date.now(),
        };
        roomsByCode.set(pairingCode, room);
        socketMeta.set(ws, { role: 'host', pairingCode });

        sendJson(ws, {
          type: 'host_registered',
          pairingCode,
          status: 'waiting',
        });
        return;
      }

      if (type === 'controller_pair') {
        const pairingCode =
          typeof msg.pairingCode === 'string'
            ? msg.pairingCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '')
            : '';
        const token = typeof msg.token === 'string' ? msg.token.trim() : '';

        const room = roomsByCode.get(pairingCode);
        if (!room || !safeEqual(token, room.token)) {
          sendJson(ws, {
            type: 'pairing_failed',
            reason: 'Invalid pairing code or expired security token',
          });
          return;
        }

        detachSocket(ws);

        if (room.controllerWs && room.controllerWs !== ws) {
          sendJson(room.controllerWs, {
            type: 'peer_disconnected',
            reason: 'Replaced by another paired controller',
          });
          socketMeta.delete(room.controllerWs);
        }

        room.controllerWs = ws;
        socketMeta.set(ws, { role: 'controller', pairingCode });

        sendJson(ws, {
          type: 'paired',
          pairingCode,
          status: 'connected',
        });
        sendJson(room.hostWs, {
          type: 'controller_connected',
          pairingCode,
          status: 'connected',
        });
        return;
      }

      if (type === 'pending_dice_select' || type === 'dice_command') {
        const meta = socketMeta.get(ws);
        if (!meta || meta.role !== 'controller') {
          sendJson(ws, {
            type: 'command_ack',
            commandId: typeof msg.commandId === 'string' ? msg.commandId : '',
            accepted: false,
            reason: 'Controller not paired',
          });
          return;
        }

        const room = roomsByCode.get(meta.pairingCode);
        if (!room || room.controllerWs !== ws) {
          sendJson(ws, {
            type: 'command_ack',
            commandId: typeof msg.commandId === 'string' ? msg.commandId : '',
            accepted: false,
            reason: 'Pairing session no longer active',
          });
          return;
        }

        const token = typeof msg.token === 'string' ? msg.token : '';
        const commandId = typeof msg.commandId === 'string' ? msg.commandId : '';
        const value = typeof msg.value === 'number' ? msg.value : -1;
        const color = typeof msg.color === 'string' ? msg.color : '';

        if (!safeEqual(token, room.token)) {
          sendJson(ws, {
            type: 'command_ack',
            commandId,
            accepted: false,
            reason: 'Unauthorized controller token',
          });
          return;
        }

        if (!commandId || room.seenCommandIds.has(commandId)) {
          sendJson(ws, {
            type: 'command_ack',
            commandId,
            accepted: false,
            reason: 'Duplicate selection ignored',
          });
          return;
        }

        if (!Number.isInteger(value) || value < 1 || value > 6) {
          sendJson(ws, {
            type: 'command_ack',
            commandId,
            accepted: false,
            reason: 'Invalid dice value',
          });
          return;
        }

        if (!['red', 'green', 'yellow', 'blue'].includes(color)) {
          sendJson(ws, {
            type: 'command_ack',
            commandId,
            accepted: false,
            reason: 'Invalid player colour',
          });
          return;
        }

        // Bound seen command ID set size in memory
        if (room.seenCommandIds.size > 500) {
          const oldest = room.seenCommandIds.values().next().value;
          if (oldest) room.seenCommandIds.delete(oldest);
        }
        room.seenCommandIds.add(commandId);

        sendJson(room.hostWs, {
          type: 'pending_dice_select',
          commandId,
          seq: typeof msg.seq === 'number' ? msg.seq : 0,
          token: room.token,
          color,
          value,
          source: msg.source === 'volume-up' ? 'volume-up' : 'fallback-pad',
          sentAt: typeof msg.sentAt === 'number' ? msg.sentAt : Date.now(),
        });
        return;
      }

      if (type === 'god_mode_set') {
        const meta = socketMeta.get(ws);
        if (!meta || meta.role !== 'controller') return;
        const room = roomsByCode.get(meta.pairingCode);
        if (!room || room.controllerWs !== ws) return;

        const token = typeof msg.token === 'string' ? msg.token : '';
        if (!safeEqual(token, room.token)) return;

        const rawColor = msg.color;
        const color =
          rawColor === null
            ? null
            : typeof rawColor === 'string' &&
                ['red', 'green', 'yellow', 'blue'].includes(rawColor)
              ? rawColor
              : undefined;
        if (color === undefined) return;

        sendJson(room.hostWs, {
          type: 'god_mode_set',
          token: room.token,
          color,
          sentAt: typeof msg.sentAt === 'number' ? msg.sentAt : Date.now(),
        });
        return;
      }

      if (type === 'sync_request') {
        const meta = socketMeta.get(ws);
        if (!meta || meta.role !== 'controller') return;
        const room = roomsByCode.get(meta.pairingCode);
        if (!room || room.controllerWs !== ws) return;

        const token = typeof msg.token === 'string' ? msg.token : '';
        if (!safeEqual(token, room.token)) return;

        sendJson(room.hostWs, {
          type: 'sync_request',
          token: room.token,
          sentAt: typeof msg.sentAt === 'number' ? msg.sentAt : Date.now(),
        });
        return;
      }

      if (
        type === 'command_ack' ||
        type === 'game_state_sync' ||
        type === 'dice_rolled' ||
        type === 'live_token_anim'
      ) {
        const meta = socketMeta.get(ws);
        if (!meta || meta.role !== 'host') return;
        const room = roomsByCode.get(meta.pairingCode);
        if (!room || room.hostWs !== ws || !room.controllerWs) return;
        sendJson(room.controllerWs, msg);
        return;
      }

      if (type === 'disconnect_controller') {
        const meta = socketMeta.get(ws);
        if (!meta) return;
        const room = roomsByCode.get(meta.pairingCode);
        if (!room) return;

        if (meta.role === 'host' && room.controllerWs) {
          const ctrl = room.controllerWs;
          room.controllerWs = null;
          socketMeta.delete(ctrl);
          sendJson(ctrl, {
            type: 'peer_disconnected',
            reason: 'Disconnected by main game',
          });
          sendJson(ws, {
            type: 'controller_disconnected',
            reason: 'Disconnected by user',
          });
        } else if (meta.role === 'controller' && room.controllerWs === ws) {
          room.controllerWs = null;
          socketMeta.delete(ws);
          sendJson(room.hostWs, {
            type: 'controller_disconnected',
            reason: 'Controller disconnected',
          });
          sendJson(ws, {
            type: 'peer_disconnected',
            reason: 'Disconnected cleanly',
          });
        }
      }
    });

    ws.on('close', () => detachSocket(ws));
    ws.on('error', () => detachSocket(ws));
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`LUDO CLASSIC server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
