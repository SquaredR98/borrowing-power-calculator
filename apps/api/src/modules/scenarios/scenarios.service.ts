import { Injectable, NotFoundException } from '@nestjs/common';

import type { ClientInput, Scenario, ScenarioSummary } from '@bp/shared';

import { toScenario, toScenarioSummary } from '../../data/mappers/scenario.mapper.js';
import { ScenariosRepository } from '../../data/repositories/scenarios.repository.js';
import { CalculatorService } from '../calculator/calculator.service.js';

interface SaveScenario {
  name: string;
  input: ClientInput;
}

/**
 * Saved scenarios. Every save recalculates on the server with the current
 * lender rules, so stored numbers always come from the real calculator.
 */
@Injectable()
export class ScenariosService {
  constructor(
    private readonly scenarios: ScenariosRepository,
    private readonly calculator: CalculatorService,
  ) {}

  async list(): Promise<ScenarioSummary[]> {
    return (await this.scenarios.findAll()).map(toScenarioSummary);
  }

  async get(id: string): Promise<Scenario> {
    const row = await this.scenarios.findById(id);
    if (!row) throw new NotFoundException('Scenario not found');
    return toScenario(row);
  }

  async create({ name, input }: SaveScenario): Promise<Scenario> {
    const comparison = await this.calculator.calculate(input);
    return toScenario(await this.scenarios.create({ name, input, comparison }));
  }

  async update(id: string, { name, input }: SaveScenario): Promise<Scenario> {
    const comparison = await this.calculator.calculate(input);
    const row = await this.scenarios.update(id, { name, input, comparison });
    if (!row) throw new NotFoundException('Scenario not found');
    return toScenario(row);
  }

  async delete(id: string): Promise<void> {
    if (!(await this.scenarios.delete(id))) throw new NotFoundException('Scenario not found');
  }
}
