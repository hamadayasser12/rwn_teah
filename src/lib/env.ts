/**
 * Central place for resolving connection strings.
 *
 * On Vercel, connecting Neon from the Storage tab injects these automatically:
 *   - DATABASE_URL            (pooled — used by the app at runtime)
 *   - DATABASE_URL_UNPOOLED   (direct — used by Prisma migrations)
 * Older Vercel Postgres style names are also accepted as fallbacks.
 * Nothing needs to be typed manually.
 */

export function getRuntimeDatabaseUrl(): string | undefined {
  return (
    process.env.DATABASE_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    process.env.POSTGRES_URL ||
    undefined
  );
}

export function getDirectDatabaseUrl(): string | undefined {
  return (
    process.env.DIRECT_URL ||
    process.env.DATABASE_URL_UNPOOLED ||
    process.env.POSTGRES_URL_NON_POOLING ||
    getRuntimeDatabaseUrl()
  );
}

export function isLocalDatabase(url: string | undefined): boolean {
  if (!url) return false;
  return url.includes("localhost") || url.includes("127.0.0.1");
}
