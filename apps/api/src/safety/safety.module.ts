import { Module } from "@nestjs/common";
import { FreeModelsModule } from "../free-models/free-models.module.js";
import { SafetyService } from "./safety.service.js";

@Module({
  imports: [FreeModelsModule],
  providers: [SafetyService],
  exports: [SafetyService],
})
export class SafetyModule {}
