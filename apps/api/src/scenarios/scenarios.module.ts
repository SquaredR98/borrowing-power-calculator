import { Module } from '@nestjs/common';
import { CalculatorModule } from '../calculator/calculator.module.js';
import { ScenariosController } from './scenarios.controller.js';
import { ScenariosRepository } from './scenarios.repository.js';
import { ScenariosService } from './scenarios.service.js';

@Module({
  imports: [CalculatorModule],
  controllers: [ScenariosController],
  providers: [ScenariosService, ScenariosRepository],
})
export class ScenariosModule {}
