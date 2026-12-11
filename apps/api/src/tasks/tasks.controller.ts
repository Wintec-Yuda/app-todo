import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AccessTokenGuard, type AuthUser, CurrentUser } from '../auth/access-token.guard.js';
import { CreateTaskDto, UpdateTaskDto } from './dto/task.dto.js';
import { type TaskView, TasksService } from './tasks.service.js';

/** CRUD tugas (docs/api.md). Semua endpoint perlu token; batas request memakai batas umum. */
@Controller('tasks')
@UseGuards(AccessTokenGuard)
export class TasksController {
  constructor(private readonly tasks: TasksService) {}

  @Get()
  list(@CurrentUser() user: AuthUser): Promise<TaskView[]> {
    return this.tasks.list(user.id);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateTaskDto): Promise<TaskView> {
    return this.tasks.create(user.id, dto);
  }

  @Get(':id')
  get(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<TaskView> {
    return this.tasks.get(user.id, id);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateTaskDto,
  ): Promise<TaskView> {
    if (dto.title === undefined && dto.done === undefined) {
      // Bentuk sama dengan error ValidationPipe: message berupa daftar, code VALIDATION_ERROR.
      throw new BadRequestException(['title or done must be provided']);
    }
    return this.tasks.update(user.id, id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<void> {
    return this.tasks.remove(user.id, id);
  }
}
