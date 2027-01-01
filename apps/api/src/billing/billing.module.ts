import { Logger, Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { ENV, type Env } from "../config/env.js";
import { BillingSyncService } from "./billing-sync.service.js";
import { BillingController } from "./billing.controller.js";
import { BillingService } from "./billing.service.js";
import { createDodoClient, DODO } from "./dodo.js";

@Module({
  imports: [AuthModule],
  controllers: [BillingController],
  providers: [
    BillingService,
    BillingSyncService,
    { provide: DODO, inject: [ENV], useFactory: (env: Env) => createDodoClient(env, new Logger("Billing")) },
  ],
  exports: [BillingService],
})
export class BillingModule {}
