import { Transform } from 'class-transformer';
import { IsBoolean, IsString, Length, ValidateIf } from 'class-validator';

/** Batas judul, sama dengan kolom `tasks.title` varchar(100) di docs/erd.md. */
export const TITLE_MAX = 100;

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

const TITLE_MESSAGE = `title must be 1 to ${TITLE_MAX} characters`;

export class CreateTaskDto {
  @Transform(trim)
  @IsString()
  @Length(1, TITLE_MAX, { message: TITLE_MESSAGE })
  title: string;
}

/**
 * Boleh `title` saja, `done` saja, atau keduanya; minimal salah satu (docs/api.md).
 * ValidateIf (bukan IsOptional) supaya `null` ditolak, tidak dianggap "tidak dikirim".
 * Syarat "minimal salah satu" dicek di TasksController.update.
 */
export class UpdateTaskDto {
  @ValidateIf((o: UpdateTaskDto) => o.title !== undefined)
  @Transform(trim)
  @IsString()
  @Length(1, TITLE_MAX, { message: TITLE_MESSAGE })
  title?: string;

  @ValidateIf((o: UpdateTaskDto) => o.done !== undefined)
  @IsBoolean()
  done?: boolean;
}
