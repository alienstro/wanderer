import { Module } from "@nestjs/common";
import { FetchOpenRouterPricesClient, OPENROUTER_PRICES_CLIENT } from "../ai/openrouter-prices.js";
import { AuthModule } from "../auth/auth.module.js";
import { CharactersModule } from "../characters/characters.module.js";
import { FreeModelsModule } from "../free-models/free-models.module.js";
import { AdminController } from "./admin.controller.js";
import { AdminService } from "./admin.service.js";
import { EnergyAdminController } from "./energy-admin.controller.js";
import { EnergyAdminService } from "./energy-admin.service.js";
import { OverviewController } from "./overview.controller.js";
import { OverviewService } from "./overview.service.js";
import { UserEnergyAdminController } from "./user-energy-admin.controller.js";
import { UserEnergyAdminService } from "./user-energy-admin.service.js";

@Module({
  imports: [AuthModule, CharactersModule, FreeModelsModule],
  controllers: [AdminController, OverviewController, EnergyAdminController, UserEnergyAdminController],
  providers: [
    AdminService,
    OverviewService,
    EnergyAdminService,
    UserEnergyAdminService,
    { provide: OPENROUTER_PRICES_CLIENT, useFactory: () => new FetchOpenRouterPricesClient() },
  ],
})
export class AdminModule {}
