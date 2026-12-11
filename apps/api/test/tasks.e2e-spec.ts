import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { TITLE_MAX } from '../src/tasks/dto/task.dto.js';
import { createTestApp, FakeMailQueue, resetData } from './app.js';

const PASSWORD = 'rahasia123';
const MISSING_ID = '00000000-0000-4000-8000-000000000000';

interface TaskBody {
  id: string;
  title: string;
  done: boolean;
  photoUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

describe('Tugas: CRUD, validasi, dan hak akses', () => {
  let app: NestExpressApplication;
  let mail: FakeMailQueue;
  let prisma: PrismaService;

  const http = () => request(app.getHttpServer());

  /** Akun terverifikasi; mengembalikan access token mobile dan id user. */
  async function signUp(email: string): Promise<{ token: string; userId: string }> {
    await http().post('/v1/auth/register').send({ email, password: PASSWORD }).expect(201);
    const res = await http()
      .post('/v1/auth/verify-email')
      .set('X-Client', 'mobile')
      .send({ email, code: mail.lastCodeFor(email, 'verify-email'), password: PASSWORD })
      .expect(200);
    return { token: res.body.accessToken, userId: res.body.user.id };
  }

  /** Request dengan access token mobile (header Authorization). */
  const as = (token: string) => ({
    list: () => http().get('/v1/tasks').set('Authorization', `Bearer ${token}`),
    get: (id: string) => http().get(`/v1/tasks/${id}`).set('Authorization', `Bearer ${token}`),
    create: (body: unknown) =>
      http().post('/v1/tasks').set('Authorization', `Bearer ${token}`).send(body as object),
    update: (id: string, body: unknown) =>
      http().patch(`/v1/tasks/${id}`).set('Authorization', `Bearer ${token}`).send(body as object),
    remove: (id: string) => http().delete(`/v1/tasks/${id}`).set('Authorization', `Bearer ${token}`),
  });

  const expectValidationError = (body: Record<string, unknown>) =>
    expect(body).toMatchObject({ statusCode: 400, code: 'VALIDATION_ERROR', error: 'Bad Request' });

  beforeAll(async () => {
    mail = new FakeMailQueue();
    app = await createTestApp({ throttle: false, mailQueue: mail });
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    mail.jobs.length = 0;
    await resetData(app);
  });

  afterAll(async () => {
    await resetData(app);
    await app.close();
  });

  describe('alur dasar', () => {
    it('tambah, lihat, ubah, tandai selesai, dan hapus tugas', async () => {
      const { token, userId } = await signUp('ani@example.com');
      const api = as(token);

      const created = await api.create({ title: '  Belajar PRD  ' }).expect(201);
      const task = created.body as TaskBody;
      expect(Object.keys(task).sort()).toEqual(
        ['createdAt', 'done', 'id', 'photoUrl', 'title', 'updatedAt'].sort(),
      );
      expect(task).toMatchObject({ title: 'Belajar PRD', done: false, photoUrl: null });
      expect(task.createdAt).toMatch(ISO_DATE);
      expect(task.updatedAt).toMatch(ISO_DATE);
      // Tersimpan milik user dari token.
      expect((await prisma.task.findUniqueOrThrow({ where: { id: task.id } })).userId).toBe(userId);

      expect((await api.get(task.id).expect(200)).body).toEqual(task);
      expect((await api.list().expect(200)).body).toEqual([task]);

      const renamed = await api.update(task.id, { title: 'Belajar ERD' }).expect(200);
      expect(renamed.body).toMatchObject({ id: task.id, title: 'Belajar ERD', done: false });
      expect(Date.parse(renamed.body.updatedAt)).toBeGreaterThanOrEqual(Date.parse(task.updatedAt));

      const finished = await api.update(task.id, { done: true }).expect(200);
      expect(finished.body).toMatchObject({ title: 'Belajar ERD', done: true });

      const both = await api.update(task.id, { title: 'Ulang', done: false }).expect(200);
      expect(both.body).toMatchObject({ title: 'Ulang', done: false });

      const removed = await api.remove(task.id).expect(204);
      expect(removed.text).toBe('');
      expect(await prisma.task.count()).toBe(0);
      await api.get(task.id).expect(404);
    });

    it('web: memakai access token dari cookie', async () => {
      await http().post('/v1/auth/register').send({ email: 'web@example.com', password: PASSWORD });
      const verified = await http()
        .post('/v1/auth/verify-email')
        .send({ email: 'web@example.com', code: mail.lastCodeFor('web@example.com'), password: PASSWORD })
        .expect(200);
      const agent = request.agent(app.getHttpServer());
      const cookieHeader = (verified.headers['set-cookie'] as unknown as string[])
        .map((c) => c.split(';')[0])
        .join('; ');

      const created = await agent
        .post('/v1/tasks')
        .set('Cookie', cookieHeader)
        .send({ title: 'Dari web' })
        .expect(201);
      const list = await agent.get('/v1/tasks').set('Cookie', cookieHeader).expect(200);
      expect(list.body).toEqual([created.body]);
    });
  });

  describe('GET /v1/tasks', () => {
    it('belum selesai di atas, lalu yang terbaru', async () => {
      const { token, userId } = await signUp('budi@example.com');
      const at = (minute: number) => new Date(Date.UTC(2026, 11, 11, 5, minute));
      await prisma.task.createMany({
        data: [
          { userId, title: 'lama selesai', done: true, createdAt: at(1) },
          { userId, title: 'lama belum', done: false, createdAt: at(2) },
          { userId, title: 'baru selesai', done: true, createdAt: at(3) },
          { userId, title: 'baru belum', done: false, createdAt: at(4) },
        ],
      });

      const res = await as(token).list().expect(200);
      expect(res.body.map((t: TaskBody) => t.title)).toEqual([
        'baru belum',
        'lama belum',
        'baru selesai',
        'lama selesai',
      ]);
    });

    it('daftar kosong untuk user baru', async () => {
      const { token } = await signUp('citra@example.com');
      expect((await as(token).list().expect(200)).body).toEqual([]);
    });
  });

  describe('validasi', () => {
    let api: ReturnType<typeof as>;
    let taskId: string;

    beforeEach(async () => {
      const { token } = await signUp('dodi@example.com');
      api = as(token);
      taskId = (await api.create({ title: 'Awal' }).expect(201)).body.id;
    });

    it.each([
      ['kosong', ''],
      ['spasi saja', '    '],
      ['lebih dari 100 karakter', 'a'.repeat(TITLE_MAX + 1)],
      ['bukan teks', 123],
      ['null', null],
    ])('judul %s ditolak saat tambah dan ubah', async (_, title) => {
      const created = await api.create({ title }).expect(400);
      expectValidationError(created.body);
      expect(created.body.message).toEqual(expect.arrayContaining([expect.stringContaining('title')]));

      const updated = await api.update(taskId, { title }).expect(400);
      expectValidationError(updated.body);
      expect((await api.get(taskId)).body.title).toBe('Awal');
    });

    it('judul 100 karakter diterima, spasi di ujung tidak dihitung', async () => {
      const title = 'a'.repeat(TITLE_MAX);
      const res = await api.create({ title: `  ${title}  ` }).expect(201);
      expect(res.body.title).toBe(title);
    });

    it('judul wajib saat tambah', async () => {
      expectValidationError((await api.create({}).expect(400)).body);
    });

    it.each([['teks', 'true'], ['angka', 1], ['null', null]])(
      'done berupa %s ditolak',
      async (_, done) => {
        expectValidationError((await api.update(taskId, { done }).expect(400)).body);
        expect((await api.get(taskId)).body.done).toBe(false);
      },
    );

    it('PATCH tanpa title dan done ditolak', async () => {
      const res = await api.update(taskId, {}).expect(400);
      expect(res.body).toEqual({
        statusCode: 400,
        code: 'VALIDATION_ERROR',
        message: ['title or done must be provided'],
        error: 'Bad Request',
      });
    });

    it('field yang tidak dikenal di body ditolak', async () => {
      const userId = (await prisma.user.findFirstOrThrow()).id;
      const created = await api.create({ title: 'x', done: true }).expect(400);
      expect(created.body.message).toContain('property done should not exist');

      for (const body of [
        { title: 'x', userId: 'lain' },
        { done: true, photoKey: 'a.jpg' },
        { done: true, id: MISSING_ID },
      ]) {
        expectValidationError((await api.update(taskId, body).expect(400)).body);
      }
      const task = await prisma.task.findUniqueOrThrow({ where: { id: taskId } });
      expect(task).toMatchObject({ title: 'Awal', done: false, userId, photoKey: null });
    });
  });

  describe('hak akses', () => {
    it('user A tidak bisa membaca, mengubah, atau menghapus tugas user B', async () => {
      const a = as((await signUp('eka@example.com')).token);
      const b = as((await signUp('fajar@example.com')).token);
      const taskB = (await b.create({ title: 'Milik B' }).expect(201)).body as TaskBody;

      const notFound = {
        statusCode: 404,
        code: 'TASK_NOT_FOUND',
        message: 'Task not found',
        error: 'Not Found',
      };
      expect((await a.get(taskB.id).expect(404)).body).toEqual(notFound);
      expect((await a.update(taskB.id, { title: 'Diambil A', done: true }).expect(404)).body).toEqual(
        notFound,
      );
      expect((await a.remove(taskB.id).expect(404)).body).toEqual(notFound);
      expect((await a.list().expect(200)).body).toEqual([]);

      // Tugas B tidak berubah.
      expect((await b.get(taskB.id).expect(200)).body).toEqual(taskB);
    });

    it('id yang tidak ada atau bukan uuid dijawab TASK_NOT_FOUND', async () => {
      const api = as((await signUp('gita@example.com')).token);
      for (const id of [MISSING_ID, 'bukan-uuid', '1']) {
        expect((await api.get(id).expect(404)).body.code).toBe('TASK_NOT_FOUND');
        expect((await api.update(id, { done: true }).expect(404)).body.code).toBe('TASK_NOT_FOUND');
        expect((await api.remove(id).expect(404)).body.code).toBe('TASK_NOT_FOUND');
      }
    });

    it('request tanpa token atau dengan token salah ditolak', async () => {
      const unauthorized = {
        statusCode: 401,
        code: 'UNAUTHORIZED',
        error: 'Unauthorized',
      };
      const requests = () => [
        http().get('/v1/tasks'),
        http().post('/v1/tasks').send({ title: 'x' }),
        http().get(`/v1/tasks/${MISSING_ID}`),
        http().patch(`/v1/tasks/${MISSING_ID}`).send({ done: true }),
        http().delete(`/v1/tasks/${MISSING_ID}`),
      ];
      for (const req of requests()) {
        expect((await req.expect(401)).body).toMatchObject(unauthorized);
      }
      for (const req of requests()) {
        expect((await req.set('Authorization', 'Bearer salah').expect(401)).body).toMatchObject(
          unauthorized,
        );
      }
      expect(await prisma.task.count()).toBe(0);
    });

    it('menghapus user ikut menghapus tugasnya', async () => {
      const { token, userId } = await signUp('hana@example.com');
      await as(token).create({ title: 'x' }).expect(201);
      await prisma.user.delete({ where: { id: userId } });
      expect(await prisma.task.count()).toBe(0);
    });
  });
});
