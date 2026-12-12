import http from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { db, rowToUser, rowToChannel } from './db';
import { hashToken, parseCookies, cleanString } from './security';
import type { ChatChannel, ChatMessage, UserAccount } from '../src/types';

interface AuthedSocket extends WebSocket {
  userId: string;
  user: UserAccount;
  isAlive: boolean;
}

const clientsByUser = new Map<string, Set<AuthedSocket>>();

function authenticateWsRequest(req: http.IncomingMessage): UserAccount | null {
  try {
    const cookies = parseCookies(req.headers.cookie);
    const url = new URL(req.url || '/', 'http://localhost');
    const queryToken = url.searchParams.get('token') || '';
    const token = cookies.krukov_session || queryToken;
    if (!token) return null;

    const tokenHash = hashToken(token);
    const session = db
      .prepare('SELECT user_id, expires_at FROM sessions WHERE token_hash = ?')
      .get(tokenHash) as { user_id: string; expires_at: string } | undefined;

    if (!session) return null;
    if (new Date(session.expires_at).getTime() <= Date.now()) {
      db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
      return null;
    }

    const userRow = db.prepare('SELECT * FROM users WHERE id = ? AND active = 1').get(session.user_id);
    if (!userRow) return null;
    return rowToUser(userRow);
  } catch {
    return null;
  }
}

export function canAccessChannel(user: UserAccount, channelId: string): boolean {
  if (channelId.startsWith('dm_')) {
    const parts = channelId.slice(3).split('_');
    return parts.includes(user.id);
  }
  const chRow = db.prepare('SELECT * FROM chat_channels WHERE id = ?').get(channelId);
  if (!chRow) return false;
  const ch = rowToChannel(chRow);
  if (!ch.isPrivate) return true;
  if (user.role === 'admin') return true;
  if (ch.participantIds && ch.participantIds.includes(user.id)) return true;
  if (ch.allowedRoles && ch.allowedRoles.includes(user.role)) return true;
  return false;
}

function sendJson(ws: WebSocket, data: unknown) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(data));
  }
}

export function getOnlineUserIds(): string[] {
  return Array.from(clientsByUser.keys());
}

function broadcastPresence() {
  const payload = { type: 'presence:update', onlineUserIds: getOnlineUserIds() };
  for (const sockets of clientsByUser.values()) {
    for (const s of sockets) {
      sendJson(s, payload);
    }
  }
}

export function broadcastDataChanged(entity: string, action = 'updated') {
  const payload = { type: 'data:changed', entity, action, timestamp: Date.now() };
  for (const sockets of clientsByUser.values()) {
    for (const s of sockets) {
      sendJson(s, payload);
    }
  }
}

export function broadcastChatMessage(message: ChatMessage) {
  const payload = { type: 'chat:message', message };
  for (const sockets of clientsByUser.values()) {
    for (const s of sockets) {
      if (canAccessChannel(s.user, message.channelId)) {
        sendJson(s, payload);
      }
    }
  }
}

export function broadcastChannelCreated(channel: ChatChannel) {
  const payload = { type: 'channel:created', channel };
  for (const sockets of clientsByUser.values()) {
    for (const s of sockets) {
      if (canAccessChannel(s.user, channel.id)) {
        sendJson(s, payload);
      }
    }
  }
}

export function sendToUser(userId: string, data: unknown): boolean {
  const sockets = clientsByUser.get(userId);
  if (!sockets || sockets.size === 0) return false;
  let sent = false;
  for (const s of sockets) {
    if (s.readyState === WebSocket.OPEN) {
      s.send(JSON.stringify(data));
      sent = true;
    }
  }
  return sent;
}

export function createWebSocketServer(server: http.Server) {
  const wss = new WebSocketServer({ server, path: '/ws' });

  const heartbeat = setInterval(() => {
    for (const sockets of clientsByUser.values()) {
      for (const ws of sockets) {
        if (!ws.isAlive) {
          ws.terminate();
          continue;
        }
        ws.isAlive = false;
        ws.ping();
      }
    }
  }, 30000);

  wss.on('close', () => {
    clearInterval(heartbeat);
  });

  wss.on('connection', (rawWs, req) => {
    const user = authenticateWsRequest(req);
    if (!user) {
      rawWs.close(4001, 'Unauthorized');
      return;
    }

    const ws = rawWs as AuthedSocket;
    ws.userId = user.id;
    ws.user = user;
    ws.isAlive = true;

    if (!clientsByUser.has(user.id)) {
      clientsByUser.set(user.id, new Set());
    }
    clientsByUser.get(user.id)!.add(ws);

    sendJson(ws, { type: 'connected', userId: user.id, onlineUserIds: getOnlineUserIds() });
    broadcastPresence();

    ws.on('pong', () => {
      ws.isAlive = true;
    });

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (!msg || typeof msg.type !== 'string') return;

        if (msg.type === 'ping') {
          sendJson(ws, { type: 'pong' });
          return;
        }

        // Real-time chat message via WS
        if (msg.type === 'chat:send' && msg.message) {
          const m = msg.message as Partial<ChatMessage>;
          const channelId = cleanString(m.channelId, 120);
          if (!channelId || !canAccessChannel(ws.user, channelId)) {
            sendJson(ws, { type: 'error', message: 'Accès au salon refusé.' });
            return;
          }

          const now = new Date();
          const id = cleanString(m.id, 80) || `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          const saved: ChatMessage = {
            id,
            channelId,
            senderId: ws.user.id,
            senderName: ws.user.name,
            senderRole: ws.user.role,
            senderAvatar: ws.user.photoUrl,
            timestamp: now.toISOString(),
            date: now.toISOString().split('T')[0],
            time: now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
            type: (m.type as ChatMessage['type']) || 'text',
            text: m.text ? cleanString(m.text, 5000) : undefined,
            fileUrl: m.fileUrl,
            fileName: m.fileName ? cleanString(m.fileName, 255) : undefined,
            fileSize: typeof m.fileSize === 'number' ? m.fileSize : undefined,
            fileType: m.fileType ? cleanString(m.fileType, 120) : undefined,
            audioDuration: typeof m.audioDuration === 'number' ? m.audioDuration : undefined,
            audioWaveform: Array.isArray(m.audioWaveform) ? m.audioWaveform : undefined,
            callInfo: m.callInfo,
            location: m.location,
            status: 'delivered',
          };

          db.prepare(`
            INSERT OR IGNORE INTO chat_messages (
              id, channel_id, sender_id, sender_name, sender_role, sender_avatar,
              timestamp, date, time, type, text, file_url, file_name, file_size, file_type,
              audio_duration, audio_waveform_json, call_info_json, location_json, status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).run(
            saved.id,
            saved.channelId,
            saved.senderId,
            saved.senderName,
            saved.senderRole,
            saved.senderAvatar || null,
            saved.timestamp,
            saved.date,
            saved.time,
            saved.type,
            saved.text || null,
            saved.fileUrl || null,
            saved.fileName || null,
            saved.fileSize ?? null,
            saved.fileType || null,
            saved.audioDuration ?? null,
            saved.audioWaveform ? JSON.stringify(saved.audioWaveform) : null,
            saved.callInfo ? JSON.stringify(saved.callInfo) : null,
            saved.location ? JSON.stringify(saved.location) : null,
            saved.status
          );

          broadcastChatMessage(saved);
          return;
        }

        // Real WebRTC Signaling Relay
        if (msg.type.startsWith('webrtc:')) {
          const targetUserId = cleanString(msg.targetUserId, 80);
          const channelId = cleanString(msg.channelId, 120);
          const callId = cleanString(msg.callId, 100);

          const envelope = {
            ...msg,
            callId,
            channelId,
            fromUserId: ws.user.id,
            fromUserName: ws.user.name,
            fromUserRole: ws.user.role,
          };

          if (targetUserId) {
            const delivered = sendToUser(targetUserId, envelope);
            if (!delivered && msg.type === 'webrtc:offer') {
              sendJson(ws, {
                type: 'webrtc:unavailable',
                callId,
                targetUserId,
                reason: 'Le destinataire est actuellement hors ligne.',
              });
            }
            return;
          }

          if (channelId && canAccessChannel(ws.user, channelId)) {
            let recipients = 0;
            for (const [uid, sockets] of clientsByUser.entries()) {
              if (uid === ws.user.id) continue;
              for (const s of sockets) {
                if (canAccessChannel(s.user, channelId)) {
                  sendJson(s, envelope);
                  recipients++;
                }
              }
            }
            if (recipients === 0 && msg.type === 'webrtc:offer') {
              sendJson(ws, {
                type: 'webrtc:unavailable',
                callId,
                channelId,
                reason: 'Aucun autre membre de ce salon n\'est connecté actuellement.',
              });
            }
          }
        }
      } catch (err) {
        console.error('WebSocket message error:', err);
      }
    });

    ws.on('close', () => {
      const set = clientsByUser.get(ws.userId);
      if (set) {
        set.delete(ws);
        if (set.size === 0) {
          clientsByUser.delete(ws.userId);
        }
      }
      broadcastPresence();
    });
  });

  return wss;
}
