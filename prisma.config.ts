import "dotenv/config";
import { defineConfig } from "prisma/config";

function isUsable(val: string | undefined): val is string {
  if (!val || !val.trim()) return false;
  const v = val.trim();
  if (!v.startsWith("postgres://") && !v.startsWith("postgresql://")) return false;
  if (process.env.VERCEL === "1" && (v.includes("localhost") || v.includes("127.0.0.1"))) {
    return false;
  }
  return true;
}

function resolveDirectUrl(): string {
  const suffixes = [
    "DIRECT_URL",
    "DATABASE_URL_UNPOOLED",
    "POSTGRES_URL_NON_POOLING",
    "DATABASE_URL",
    "POSTGRES_PRISMA_URL",
    "POSTGRES_URL",
  ];
  for (const name of suffixes) {
    if (isUsable(process.env[name])) return process.env[name]!.trim();
  }
  const keys = Object.keys(process.env);
  for (const suffix of suffixes) {
    const k = keys.find((key) => key.endsWith(`_${suffix}`) && isUsable(process.env[key]));
    if (k) return process.env[k]!.trim();
  }
  return "postgresql://postgres:postgres@localhost:5432/rwn_teacher_os";
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: resolveDirectUrl(),
  },
});
