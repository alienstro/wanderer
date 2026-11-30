import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "../app.module.js";
import { StarterCharactersService } from "../characters/starter-characters.service.js";
import { loadEnv } from "../config/env.js";

/**
 * The re-runnable command that adds the original starter characters, with the system account "wanderer" as creator.
 * Run it in the API container: `node dist/scripts/seed-starter-characters.js --dry-run`, then without `--dry-run`.
 * A second run adds nothing, because the creator and the title are the key.
 */
const dryRun = process.argv.includes("--dry-run");
const app = await NestFactory.createApplicationContext(AppModule.forRoot(loadEnv(process.env)), { logger: ["error", "warn"] });
try {
  const result = await app.get(StarterCharactersService).seed({ dryRun });
  const verb = dryRun ? "would add" : "added";
  console.log(`The command ${verb} ${result.created.length} characters and skipped ${result.skipped.length} that exist.`);
} finally {
  await app.close();
}
