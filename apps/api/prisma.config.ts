import { config } from 'dotenv';
import { defineConfig, env } from 'prisma/config';

// Saat ngoding, .env ada di folder utama repo. Di Docker dan CI, nilainya datang dari environment.
config({ path: '../../.env', quiet: true });

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: { url: env('DATABASE_URL') },
});
