// Shared Prisma client for the whole API. Import { prisma } from here; never
// create a second PrismaClient (each one opens its own connection pool).
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.ts";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is not set. Add it to golfBE/.env (see .env.example).");
}

export const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});
