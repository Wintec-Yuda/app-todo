import { HttpStatus, Injectable } from '@nestjs/common';
import { ApiException } from '../common/api-exception.js';
import type { Task } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { RealtimeGateway } from '../realtime/realtime.gateway.js';
import type { CreateTaskDto, UpdateTaskDto } from './dto/task.dto.js';

/** Bentuk satu tugas di response (docs/api.md). */
export interface TaskView {
  id: string;
  title: string;
  done: boolean;
  photoUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Tugas tidak ada, id bukan uuid, atau milik user lain: jawabannya sama supaya tidak bocor. */
export const taskNotFound = () =>
  new ApiException(HttpStatus.NOT_FOUND, 'TASK_NOT_FOUND', 'Task not found');

export function toTaskView(task: Task): TaskView {
  return {
    id: task.id,
    title: task.title,
    done: task.done,
    // Foto baru dibuat di Rilis 2 (sesi 12); URL-nya dibuat dari photoKey di sana.
    photoUrl: null,
    createdAt: task.createdAt.toISOString(),
    updatedAt: task.updatedAt.toISOString(),
  };
}

/**
 * Setiap query disaring dengan userId dari token (docs/keamanan.md, "Akses data orang lain").
 * Setelah data tersimpan, perangkat lain milik user yang sama diberi kabar lewat realtime.
 */
@Injectable()
export class TasksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeGateway,
  ) {}

  async list(userId: string): Promise<TaskView[]> {
    const tasks = await this.prisma.task.findMany({
      where: { userId },
      // Belum selesai di atas, lalu yang terbaru. Sesuai index (user_id, done, created_at).
      orderBy: [{ done: 'asc' }, { createdAt: 'desc' }, { id: 'asc' }],
    });
    return tasks.map(toTaskView);
  }

  async get(userId: string, id: string): Promise<TaskView> {
    if (!UUID_PATTERN.test(id)) throw taskNotFound();
    const task = await this.prisma.task.findFirst({ where: { id, userId } });
    if (!task) throw taskNotFound();
    return toTaskView(task);
  }

  async create(userId: string, dto: CreateTaskDto): Promise<TaskView> {
    const task = await this.prisma.task.create({ data: { userId, title: dto.title } });
    this.realtime.notifyTask(userId, 'task:created', task.id);
    return toTaskView(task);
  }

  async update(userId: string, id: string, dto: UpdateTaskDto): Promise<TaskView> {
    if (!UUID_PATTERN.test(id)) throw taskNotFound();
    // Satu query dengan filter pemilik, jadi tidak ada jeda antara cek dan ubah.
    const [task] = await this.prisma.task.updateManyAndReturn({
      where: { id, userId },
      data: { title: dto.title, done: dto.done },
    });
    if (!task) throw taskNotFound();
    this.realtime.notifyTask(userId, 'task:updated', task.id);
    return toTaskView(task);
  }

  async remove(userId: string, id: string): Promise<void> {
    if (!UUID_PATTERN.test(id)) throw taskNotFound();
    const { count } = await this.prisma.task.deleteMany({ where: { id, userId } });
    if (count === 0) throw taskNotFound();
    this.realtime.notifyTask(userId, 'task:deleted', id);
  }
}
