import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { loadEnvFile } from "node:process";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL("../", import.meta.url));
const prismaDirectory = join(root, "prisma");
const baseSchema = join(prismaDirectory, "schema.prisma");

function run(command) {
  const commands = new Map([
    ["generate", ["generate"]],
    ["push", ["db", "push"]],
  ]);
  const args = commands.get(command);
  if (!args) throw new Error("Expected a Prisma command: generate or push.");

  const envFile = join(root, ".env");
  if (existsSync(envFile)) loadEnvFile(envFile);

  const postgresUrl = /^postgres(?:ql)?:\/\//i;
  const databaseUrl = process.env.DATABASE_URL ?? "";
  const usePostgres = postgresUrl.test(databaseUrl);
  if (process.env.VERCEL_ENV === "production" && !usePostgres) {
    throw new Error("Set a PostgreSQL DATABASE_URL in the Vercel Production environment before deploying.");
  }
  if (databaseUrl && !usePostgres && !databaseUrl.startsWith("file:")) {
    throw new Error("DATABASE_URL must identify a SQLite file or a PostgreSQL database.");
  }

  let directory;
  try {
    let schema = baseSchema;
    const env = { ...process.env };
    if (usePostgres) {
      directory = mkdtempSync(join(prismaDirectory, ".postgresql-"));
      schema = join(directory, "schema.prisma");
      const sqliteProvider = /^(\s*provider\s*=\s*)"sqlite"\s*$/m;
      const source = readFileSync(baseSchema, "utf8");
      if (!sqliteProvider.test(source)) throw new Error("The Prisma schema has no SQLite datasource to convert.");
      writeFileSync(schema, source.replace(sqliteProvider, '$1"postgresql"'));

      if (command === "push" && env.DATABASE_URL_UNPOOLED) {
        if (!postgresUrl.test(env.DATABASE_URL_UNPOOLED)) {
          throw new Error("DATABASE_URL_UNPOOLED must be a PostgreSQL URL.");
        }
        env.DATABASE_URL = env.DATABASE_URL_UNPOOLED;
      }
    }

    const cli = require.resolve("prisma/build/index.js");
    const result = spawnSync(process.execPath, [cli, ...args, "--schema", schema], {
      cwd: root,
      env,
      stdio: "inherit",
    });
    if (result.error) throw result.error;
    return result.status ?? 1;
  } finally {
    if (directory) {
      rmSync(join(directory, "schema.prisma"), { force: true });
      rmdirSync(directory);
    }
  }
}

try {
  process.exitCode = run(process.argv[2]);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
