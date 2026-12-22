import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put } from '@nestjs/common';
import type { z } from 'zod';

import {
  SaveScenarioSchema,
  ScenarioIdSchema,
  type Scenario,
  type ScenarioSummary,
} from '@bp/shared';

import { ScenariosService } from './scenarios.service.js';

type SaveScenarioBody = z.output<typeof SaveScenarioSchema>;

/** REST endpoints for saved scenarios: /api/scenarios */
@Controller('scenarios')
export class ScenariosController {
  constructor(private readonly scenarios: ScenariosService) {}

  @Get()
  list(): Promise<ScenarioSummary[]> {
    return this.scenarios.list();
  }

  @Get(':id')
  get(@Param('id', { schema: ScenarioIdSchema }) id: string): Promise<Scenario> {
    return this.scenarios.get(id);
  }

  /** Save a new scenario. Body: { name, input }. Results are calculated here, not sent by the client. */
  @Post()
  create(@Body({ schema: SaveScenarioSchema }) body: SaveScenarioBody): Promise<Scenario> {
    return this.scenarios.create(body);
  }

  /** Edit a scenario's name/inputs; results are recalculated. */
  @Put(':id')
  update(
    @Param('id', { schema: ScenarioIdSchema }) id: string,
    @Body({ schema: SaveScenarioSchema }) body: SaveScenarioBody,
  ): Promise<Scenario> {
    return this.scenarios.update(id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  delete(@Param('id', { schema: ScenarioIdSchema }) id: string): Promise<void> {
    return this.scenarios.delete(id);
  }
}
