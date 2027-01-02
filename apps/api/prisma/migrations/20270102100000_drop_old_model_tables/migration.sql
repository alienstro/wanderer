-- Deletes the own models and the saved API keys of the users for good (ADR 0010). The owner approved it.
-- The release before this one removed them from the Prisma schema, so no running API names them.
ALTER TABLE "users" DROP COLUMN "active_proxy_id";

DROP TABLE "proxies";

DROP TABLE "api_keys";
