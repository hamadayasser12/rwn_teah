/**
 * Central place for resolving Neon Postgres & Vercel Blob env vars.
 *
 * Supports both default Vercel names (`DATABASE_URL`, `DATABASE_URL_UNPOOLED`,
 * `BLOB_READ_WRITE_TOKEN`) AND custom-prefixed Vercel Storage integrations
 * (e.g. `RWNT_DATABASE_URL`, `RWNT_POSTGRES_URL`, `RWNT_BLOB_READ_WRITE_TOKEN`).
 * On Vercel (`VERCEL=1`), any accidental `localhost` value is ignored so the
 * real Neon connection string is always picked.
 */

function isUsableDbUrl(val: string | undefined): val is string {
  if (!val || !val.trim()) return false;
  const trimmed = val.trim();
  if (!trimmed.startsWith("postgres://") && !trimmed.startsWith("postgresql://")) {
    return false;
  }
  if (
    process.env.VERCEL === "1" &&
    (trimmed.includes("localhost") || trimmed.includes("127.0.0.1"))
  ) {
    return false;
  }
  return true;
}

function findDbUrl(preferredNames: string[]): string | undefined {
  // 1. Exact standard names first
  for (const name of preferredNames) {
    const v = process.env[name];
    if (isUsableDbUrl(v)) return v.trim();
  }
  // 2. Any custom prefix injected by Vercel Storage (e.g. RWNT_DATABASE_URL, RWNT_POSTGRES_URL)
  const keys = Object.keys(process.env);
  for (const suffix of preferredNames) {
    const matchKey = keys.find(
      (k) => k.endsWith(`_${suffix}`) && isUsableDbUrl(process.env[k])
    );
    if (matchKey) return process.env[matchKey]!.trim();
  }
  return undefined;
}

export function getRuntimeDatabaseUrl(): string | undefined {
  return findDbUrl([
    "DATABASE_URL",
    "POSTGRES_PRISMA_URL",
    "POSTGRES_URL",
  ]);
}

export function getDirectDatabaseUrl(): string | undefined {
  return (
    findDbUrl([
      "DIRECT_URL",
      "DATABASE_URL_UNPOOLED",
      "POSTGRES_URL_NON_POOLING",
    ]) || getRuntimeDatabaseUrl()
  );
}

export function getBlobToken(preferPrivate = false): string | undefined {
  const candidates = preferPrivate
    ? ["BLOB_PRIVATE_READ_WRITE_TOKEN", "BLOB_READ_WRITE_TOKEN"]
    : ["BLOB_READ_WRITE_TOKEN"];

  for (const name of candidates) {
    const v = process.env[name]?.trim();
    if (v) return v;
  }

  const keys = Object.keys(process.env);
  for (const suffix of candidates) {
    const matchKey = keys.find(
      (k) => k.endsWith(`_${suffix}`) && Boolean(process.env[k]?.trim())
    );
    if (matchKey) return process.env[matchKey]!.trim();
  }
  return undefined;
}

export function isLocalDatabase(url: string | undefined): boolean {
  if (!url) return false;
  return url.includes("localhost") || url.includes("127.0.0.1");
}
