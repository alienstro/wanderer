import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { FilesModule } from "../files/files.module.js";
import { FreeModelsModule } from "../free-models/free-models.module.js";
import { SafetyModule } from "../safety/safety.module.js";
import { ChatLocks } from "./chat-locks.js";
import { ChatsController, MessagesController } from "./chats.controller.js";
import { ChatsService } from "./chats.service.js";
import { ChoicesService } from "./choices.service.js";
import { MemoryService } from "./memory.service.js";
import { DEFAULT_REPLY_TIMING, REPLY_TIMING, ReplyService } from "./reply.service.js";

@Module({
  imports: [AuthModule, FilesModule, FreeModelsModule, SafetyModule],
  controllers: [ChatsController, MessagesController],
  providers: [ChatLocks, ChatsService, ReplyService, ChoicesService, MemoryService, { provide: REPLY_TIMING, useValue: DEFAULT_REPLY_TIMING }],
  exports: [ChatsService],
})
export class ChatsModule {}
