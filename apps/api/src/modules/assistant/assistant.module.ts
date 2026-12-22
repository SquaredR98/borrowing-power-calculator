import { Module } from '@nestjs/common';

import { CalculatorModule } from '../calculator/calculator.module.js';
import { AssistantController } from './assistant.controller.js';
import { AssistantService } from './assistant.service.js';
import { LlmProviderFactory } from './llm-provider.factory.js';

@Module({
  imports: [CalculatorModule],
  controllers: [AssistantController],
  providers: [AssistantService, LlmProviderFactory],
})
export class AssistantModule {}
