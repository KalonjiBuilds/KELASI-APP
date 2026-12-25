import { defineConfig } from "prisma/config";

export default defineConfig({
  datasource: {
    url: process.env.MIGRATION_DATABASE_URL ?? process.env.DATABASE_URL ?? "postgresql://kelasi:kelasi@localhost:5432/kelasi",
  },
});
