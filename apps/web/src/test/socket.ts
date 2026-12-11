import { vi } from 'vitest';

type Listener = (...args: unknown[]) => void;

/**
 * Pengganti socket.io-client di test komponen. Test mengendalikan sisi server:
 * `serverConnect()`, `serverEmit()`, `serverReject()`, `serverDisconnect()`.
 */
export class FakeSocket {
  readonly options: Record<string, unknown>;
  readonly url: string;
  connected = false;
  /** Sama dengan Socket.IO: false sesudah ditolak middleware atau diputus. */
  active = false;
  connectCalls = 0;
  closed = false;
  private listeners = new Map<string, Set<Listener>>();

  constructor(url: string, options: Record<string, unknown>) {
    this.url = url;
    this.options = options;
  }

  on(event: string, listener: Listener): this {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set());
    this.listeners.get(event)!.add(listener);
    return this;
  }

  removeAllListeners(): this {
    this.listeners.clear();
    return this;
  }

  connect(): this {
    this.connectCalls += 1;
    this.active = true;
    return this;
  }

  disconnect(): this {
    this.closed = true;
    this.active = false;
    if (this.connected) {
      this.connected = false;
      this.fire('disconnect', 'io client disconnect');
    }
    return this;
  }

  serverConnect() {
    this.connected = true;
    this.fire('connect');
  }

  serverEmit(event: string, body: unknown) {
    this.fire(event, body);
  }

  /** Koneksi ditolak middleware (token habis). */
  serverReject() {
    this.active = false;
    this.fire('connect_error', new Error('UNAUTHORIZED'));
  }

  /** Server memutus koneksi (token habis saat tersambung). */
  serverDisconnect() {
    this.connected = false;
    this.active = false;
    this.fire('disconnect', 'io server disconnect');
  }

  /** Jaringan putus; Socket.IO menyambung ulang sendiri. */
  networkDrop() {
    this.connected = false;
    this.fire('disconnect', 'transport close');
  }

  private fire(event: string, ...args: unknown[]) {
    for (const listener of [...(this.listeners.get(event) ?? [])]) listener(...args);
  }
}

export const sockets: FakeSocket[] = [];

export const fakeIo = vi.fn((url: string, options: Record<string, unknown>) => {
  const socket = new FakeSocket(url, options);
  sockets.push(socket);
  return socket;
});

/** Socket terakhir yang dibuat layar. */
export function lastSocket(): FakeSocket {
  const socket = sockets.at(-1);
  if (!socket) throw new Error('Belum ada koneksi realtime');
  return socket;
}
