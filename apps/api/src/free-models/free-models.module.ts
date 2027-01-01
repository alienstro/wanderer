import { Module } from "@nestjs/common";
import { AI_CLIENT_FACTORY, GuardedAiClientFactory } from "../ai/ai-client.js";
import { AuthModule } from "../auth/auth.module.js";
import { MeModule } from "../me/me.module.js";
import { EnergyController, FreeModelsController } from "./free-models.controller.js";
import { FreeModelsService } from "./free-models.service.js";

@Module({
  imports: [AuthModule, MeModule],
  controllers: [FreeModelsController, EnergyController],
  providers: [FreeModelsService, { provide: AI_CLIENT_FACTORY, useFactory: () => new GuardedAiClientFactory() }],
  exports: [FreeModelsService, AI_CLIENT_FACTORY],
})
export class FreeModelsModule {}
