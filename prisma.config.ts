import "dotenv/config";
import { defineConfig } from "prisma/config";

// Direct (unpooled) URL for migrations. On Vercel + Neon this is injected
// automatically as DATABASE_URL_UNPOOLED — no manual setup needed.
const directUrl =
  process.env.DIRECT_URL ||
  process.env.DATABASE_URL_UNPOOLED ||
  process.env.POSTGRES_URL_NON_POOLING ||
  process.env.DATABASE_URL ||
  process.env.POSTGRES_URL ||
  "postgresql://postgres:postgres@localhost:5432/rwn_teacher_os";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: directUrl,
  },
});
