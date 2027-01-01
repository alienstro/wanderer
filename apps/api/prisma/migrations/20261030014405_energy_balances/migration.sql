-- CreateEnum
CREATE TYPE "EnergyBucket" AS ENUM ('daily', 'plan', 'pack');

-- AlterTable
ALTER TABLE "energy_entries" ADD COLUMN     "bucket" "EnergyBucket" NOT NULL DEFAULT 'daily';

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "pack_energy" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "plan_energy" INTEGER NOT NULL DEFAULT 0;

-- The plan balance never goes below 0. A pack balance can, after a refund of a pack.
ALTER TABLE "users" ADD CONSTRAINT "users_plan_energy_check" CHECK ("plan_energy" >= 0);
