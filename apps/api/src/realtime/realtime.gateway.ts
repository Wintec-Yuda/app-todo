import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  type OnGatewayConnection,
  type OnGatewayDisconnect,
  type OnGatewayInit,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { IncomingHttpHeaders } from 'node:http';
import type { Server, Socket } from 'socket.io';
import { ACCESS_COOKIE } from '../auth/session-transport.js';
import { TokenService } from '../auth/token.service.js';
import type { Env } from '../config/env.js';

/** Event yang dikirim ke client (docs/realtime.md). Isinya selalu `{ taskId }`. */
export type TaskEvent = 'task:created' | 'task:updated' | 'task:deleted';

/** Pesan error koneksi yang ditolak; client lalu refresh token dan menyambung lagi. */
export const REALTIME_UNAUTHORIZED = 'UNAUTHORIZED';

/** Client tidak mengirim pesan apa pun, jadi batas ukuran pesan dibuat kecil. */
const MAX_MESSAGE_BYTES = 1024;

export const userRoom = (userId: string) => `user:${userId}`;

interface SocketData {
  userId: string;
  /** Waktu access token habis (detik sejak epoch). */
  exp: number;
  expiryTimer?: NodeJS.Timeout;
}

type AppSocket = Socket<Record<string, never>, Record<string, never>, Record<string, never>, SocketData>;

/**
 * Socket.IO hanya memberi kabar; data tetap diambil lewat REST (docs/realtime.md).
 * - Hanya transport WebSocket, jadi tidak ada long-polling yang butuh CORS atau sticky session.
 * - Token dicek saat koneksi dibuka: mobile lewat `auth.token`, web lewat cookie `access_token`.
 *   Cookie hanya diterima dari origin web, supaya situs lain tidak bisa membuka koneksi atas nama user.
 * - Saat access token habis, server memutus koneksi; client refresh lalu menyambung lagi.
 */
@WebSocketGateway({
  transports: ['websocket'],
  serveClient: false,
  maxHttpBufferSize: MAX_MESSAGE_BYTES,
})
export class RealtimeGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  private readonly server?: Server;

  private readonly logger = new Logger(RealtimeGateway.name);
  private readonly webOrigin: string;

  constructor(
    private readonly tokens: TokenService,
    config: ConfigService<Env, true>,
  ) {
    this.webOrigin = new URL(config.get('WEB_ORIGIN', { infer: true })).origin;
  }

  afterInit(server: Server): void {
    server.use((socket: AppSocket, next) => {
      this.authenticate(socket.handshake.auth, socket.handshake.headers).then(
        (payload) => {
          if (!payload) return next(new Error(REALTIME_UNAUTHORIZED));
          socket.data.userId = payload.sub;
          socket.data.exp = payload.exp;
          next();
        },
        (error: unknown) => {
          this.logger.error(error);
          next(new Error(REALTIME_UNAUTHORIZED));
        },
      );
    });
  }

  async handleConnection(socket: AppSocket): Promise<void> {
    await socket.join(userRoom(socket.data.userId));
    const msLeft = socket.data.exp * 1000 - Date.now();
    socket.data.expiryTimer = setTimeout(() => socket.disconnect(true), Math.max(0, msLeft));
  }

  handleDisconnect(socket: AppSocket): void {
    clearTimeout(socket.data.expiryTimer);
  }

  /** Dipanggil setelah data tersimpan. Hanya socket milik user itu yang menerima. */
  notifyTask(userId: string, event: TaskEvent, taskId: string): void {
    this.server?.to(userRoom(userId)).emit(event, { taskId });
  }

  private authenticate(auth: Record<string, unknown>, headers: IncomingHttpHeaders) {
    const token = readSocketToken(auth, headers, this.webOrigin);
    return token ? this.tokens.verifyAccessToken(token) : Promise.resolve(null);
  }
}

/**
 * Token dari handshake: `auth.token` (mobile), atau cookie `access_token` (web) kalau origin-nya
 * sama dengan WEB_ORIGIN. WebSocket tidak dibatasi CORS, jadi origin dicek di sini.
 */
export function readSocketToken(
  auth: Record<string, unknown> | undefined,
  headers: IncomingHttpHeaders,
  webOrigin: string,
): string | undefined {
  if (auth && 'token' in auth) {
    return typeof auth.token === 'string' && auth.token !== '' ? auth.token : undefined;
  }
  if (headers.origin !== webOrigin) return undefined;
  return readCookie(headers.cookie, ACCESS_COOKIE);
}

function readCookie(header: string | undefined, name: string): string | undefined {
  for (const part of header?.split(';') ?? []) {
    const index = part.indexOf('=');
    if (index === -1 || part.slice(0, index).trim() !== name) continue;
    const raw = part.slice(index + 1).trim();
    try {
      return decodeURIComponent(raw) || undefined;
    } catch {
      return undefined;
    }
  }
  return undefined;
}
