import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { AddressInfo } from 'node:net';
import { io, type Socket } from 'socket.io-client';
import request from 'supertest';
import { readSocketToken } from '../src/realtime/realtime.gateway.js';
import { createTestApp, FakeMailQueue, resetData } from './app.js';

const PASSWORD = 'rahasia123';
const MISSING_ID = '00000000-0000-4000-8000-000000000000';
/** Lama menunggu untuk memastikan sebuah event TIDAK datang. */
const QUIET_MS = 300;

type Connected = { ok: true; socket: Socket } | { ok: false; message: string };

describe('Realtime: koneksi dan event tugas', () => {
  let app: NestExpressApplication;
  let mail: FakeMailQueue;
  let url: string;
  let webOrigin: string;
  const sockets: Socket[] = [];

  const http = () => request(app.getHttpServer());

  /** Akun terverifikasi lewat mobile: access token dan id user. */
  async function signUp(email: string): Promise<{ token: string; userId: string }> {
    await http().post('/v1/auth/register').send({ email, password: PASSWORD }).expect(201);
    const res = await http()
      .post('/v1/auth/verify-email')
      .set('X-Client', 'mobile')
      .send({ email, code: mail.lastCodeFor(email, 'verify-email'), password: PASSWORD })
      .expect(200);
    return { token: res.body.accessToken, userId: res.body.user.id };
  }

  /** Membuka koneksi Socket.IO; menunggu sampai tersambung atau ditolak. */
  function connect(options: { token?: string; headers?: Record<string, string> } = {}): Promise<Connected> {
    const socket = io(url, {
      transports: ['websocket'],
      reconnection: false,
      forceNew: true,
      auth: options.token === undefined ? {} : { token: options.token },
      extraHeaders: options.headers,
    });
    sockets.push(socket);
    return new Promise((resolve) => {
      socket.once('connect', () => resolve({ ok: true, socket }));
      socket.once('connect_error', (error) => resolve({ ok: false, message: error.message }));
    });
  }

  async function connectOk(token: string): Promise<Socket> {
    const result = await connect({ token });
    if (!result.ok) throw new Error(`Koneksi ditolak: ${result.message}`);
    return result.socket;
  }

  /** Menampung semua event tugas yang diterima satu socket. */
  function record(socket: Socket): Array<{ event: string; body: unknown }> {
    const events: Array<{ event: string; body: unknown }> = [];
    socket.onAny((event: string, body: unknown) => events.push({ event, body }));
    return events;
  }

  const nextEvent = (socket: Socket, event: string) =>
    new Promise<{ taskId: string }>((resolve) => socket.once(event, resolve));
  const quiet = () => new Promise((resolve) => setTimeout(resolve, QUIET_MS));

  const tasksOf = (token: string) => ({
    create: (title: string) =>
      http().post('/v1/tasks').set('Authorization', `Bearer ${token}`).send({ title }),
    update: (id: string, body: object) =>
      http().patch(`/v1/tasks/${id}`).set('Authorization', `Bearer ${token}`).send(body),
    remove: (id: string) => http().delete(`/v1/tasks/${id}`).set('Authorization', `Bearer ${token}`),
    get: (id: string) => http().get(`/v1/tasks/${id}`).set('Authorization', `Bearer ${token}`),
    list: () => http().get('/v1/tasks').set('Authorization', `Bearer ${token}`),
  });

  beforeAll(async () => {
    mail = new FakeMailQueue();
    app = await createTestApp({ throttle: false, mailQueue: mail });
    await app.listen(0, '127.0.0.1');
    url = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}`;
    webOrigin = new URL(app.get(ConfigService).getOrThrow<string>('WEB_ORIGIN')).origin;
  });

  beforeEach(async () => {
    mail.jobs.length = 0;
    await resetData(app);
  });

  afterEach(() => {
    for (const socket of sockets.splice(0)) socket.disconnect();
  });

  afterAll(async () => {
    await resetData(app);
    await app.close();
  });

  describe('koneksi', () => {
    it('mobile: tersambung dengan access token di auth.token', async () => {
      const { token } = await signUp('ani@example.com');
      expect((await connect({ token })).ok).toBe(true);
    });

    it('menolak koneksi tanpa token, dengan token salah, atau token dengan secret lain', async () => {
      const { userId } = await signUp('budi@example.com');
      const forged = await new JwtService().signAsync(
        { sub: userId },
        { secret: 'secret-lain-yang-panjangnya-lebih-dari-32-karakter', expiresIn: 60 },
      );
      for (const token of [undefined, '', 'bukan-jwt', forged]) {
        expect(await connect({ token })).toEqual({ ok: false, message: 'UNAUTHORIZED' });
      }
    });

    it('menolak access token yang sudah habis', async () => {
      const { userId } = await signUp('citra@example.com');
      const expired = await app.get(JwtService).signAsync({ sub: userId }, { expiresIn: -10 });
      expect(await connect({ token: expired })).toEqual({ ok: false, message: 'UNAUTHORIZED' });
    });

    it('web: cookie access_token diterima hanya dari origin web', async () => {
      await signUp('dodi@example.com');
      const login = await http()
        .post('/v1/auth/login')
        .send({ email: 'dodi@example.com', password: PASSWORD })
        .expect(200);
      const cookie = (login.headers['set-cookie'] as unknown as string[])
        .map((line) => line.split(';')[0])
        .join('; ');

      expect((await connect({ headers: { cookie, origin: webOrigin } })).ok).toBe(true);
      expect(await connect({ headers: { cookie, origin: 'http://evil.example' } })).toEqual({
        ok: false,
        message: 'UNAUTHORIZED',
      });
      expect(await connect({ headers: { cookie } })).toEqual({ ok: false, message: 'UNAUTHORIZED' });
    });

    it('server memutus koneksi saat access token habis', async () => {
      const { userId } = await signUp('eka@example.com');
      const shortLived = await app.get(JwtService).signAsync({ sub: userId }, { expiresIn: 1 });
      const socket = await connectOk(shortLived);
      const reason = await new Promise<string>((resolve) => socket.once('disconnect', resolve));
      // Client membedakan alasan ini untuk refresh lalu menyambung lagi.
      expect(reason).toBe('io server disconnect');
    });
  });

  describe('event tugas', () => {
    it('mengirim task:created, task:updated, dan task:deleted berisi { taskId } ke pemilik', async () => {
      const { token } = await signUp('fani@example.com');
      const socket = await connectOk(token);
      const events = record(socket);
      const tasks = tasksOf(token);

      const created = nextEvent(socket, 'task:created');
      const { body: task } = await tasks.create('Belajar realtime').expect(201);
      expect(await created).toEqual({ taskId: task.id });

      const updated = nextEvent(socket, 'task:updated');
      await tasks.update(task.id, { done: true }).expect(200);
      expect(await updated).toEqual({ taskId: task.id });

      const deleted = nextEvent(socket, 'task:deleted');
      await tasks.remove(task.id).expect(204);
      expect(await deleted).toEqual({ taskId: task.id });

      expect(events).toEqual([
        { event: 'task:created', body: { taskId: task.id } },
        { event: 'task:updated', body: { taskId: task.id } },
        { event: 'task:deleted', body: { taskId: task.id } },
      ]);
    });

    it('event sampai ke semua perangkat pemilik, tidak ke user lain', async () => {
      const ani = await signUp('gita@example.com');
      const budi = await signUp('hadi@example.com');
      const aniWeb = await connectOk(ani.token);
      const aniPhone = await connectOk(ani.token);
      const budiPhone = await connectOk(budi.token);
      const budiEvents = record(budiPhone);

      const onWeb = nextEvent(aniWeb, 'task:created');
      const onPhone = nextEvent(aniPhone, 'task:created');
      const { body: task } = await tasksOf(ani.token).create('Rahasia Ani').expect(201);
      expect(await onWeb).toEqual({ taskId: task.id });
      expect(await onPhone).toEqual({ taskId: task.id });

      await quiet();
      expect(budiEvents).toEqual([]);
    });

    it('data sudah tersimpan saat event diterima', async () => {
      const { token } = await signUp('indah@example.com');
      const socket = await connectOk(token);
      const tasks = tasksOf(token);
      const { body: task } = await tasks.create('Sebelum').expect(201);

      const seen = new Promise<unknown>((resolve) => {
        socket.once('task:updated', ({ taskId }: { taskId: string }) => {
          void tasks.get(taskId).then((res) => resolve(res.body));
        });
      });
      await tasks.update(task.id, { title: 'Sesudah' }).expect(200);
      expect(await seen).toMatchObject({ id: task.id, title: 'Sesudah' });
    });

    it('aksi yang gagal atau ditolak tidak mengirim event', async () => {
      const ani = await signUp('joko@example.com');
      const budi = await signUp('kiki@example.com');
      const { body: task } = await tasksOf(ani.token).create('Milik Ani').expect(201);
      const aniEvents = record(await connectOk(ani.token));
      const budiEvents = record(await connectOk(budi.token));

      await tasksOf(budi.token).update(task.id, { done: true }).expect(404);
      await tasksOf(budi.token).remove(task.id).expect(404);
      await tasksOf(ani.token).update(MISSING_ID, { done: true }).expect(404);
      await tasksOf(ani.token).update(task.id, { title: '   ' }).expect(400);
      await tasksOf(ani.token).create('').expect(400);

      await quiet();
      expect(aniEvents).toEqual([]);
      expect(budiEvents).toEqual([]);
    });
  });
});

describe('readSocketToken', () => {
  const origin = 'http://localhost:3001';

  it('mobile: memakai auth.token, tidak melihat cookie', () => {
    expect(readSocketToken({ token: 'abc' }, { cookie: 'access_token=xyz', origin }, origin)).toBe('abc');
    expect(readSocketToken({ token: 123 }, { cookie: 'access_token=xyz', origin }, origin)).toBeUndefined();
  });

  it('web: membaca cookie access_token di antara cookie lain', () => {
    expect(readSocketToken({}, { cookie: 'a=1; access_token=xyz; b=2', origin }, origin)).toBe('xyz');
    expect(readSocketToken({}, { cookie: 'xaccess_token=xyz', origin }, origin)).toBeUndefined();
    expect(readSocketToken({}, { cookie: 'access_token=%E0%A4%A', origin }, origin)).toBeUndefined();
    expect(readSocketToken(undefined, { origin }, origin)).toBeUndefined();
  });
});
