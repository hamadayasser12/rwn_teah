import { PrismaClient } from "@/generated/prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaPg } from "@prisma/adapter-pg";
import { neonConfig } from "@neondatabase/serverless";
import ws from "ws";
import { getRuntimeDatabaseUrl } from "@/lib/env";

// Enable WebSocket pooling for Neon serverless in Node.js environments
if (typeof WebSocket === "undefined") {
  neonConfig.webSocketConstructor = ws;
}

function createPrismaClient(): PrismaClient {
  const connectionString = getRuntimeDatabaseUrl();
  if (!connectionString) {
    throw new Error(
      "No database connected. On Vercel: Storage tab → connect Neon (DATABASE_URL is injected automatically)."
    );
  }

  const isNeonHost =
    connectionString.includes("neon.tech") ||
    connectionString.includes("neon-");

  if (isNeonHost) {
    const adapter = new PrismaNeon({ connectionString });
    return new PrismaClient({ adapter });
  }

  const adapter = new PrismaPg({ connectionString });
  return new PrismaClient({ adapter });
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function getPrismaClient(): PrismaClient {
  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = createPrismaClient();
  }
  return globalForPrisma.prisma;
}

export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop, receiver) {
    const client = getPrismaClient();
    const value = Reflect.get(client, prop, receiver);
    return typeof value === "function" ? value.bind(client) : value;
  },
});

export default prisma;
