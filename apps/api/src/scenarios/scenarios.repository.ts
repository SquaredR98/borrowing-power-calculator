import { Injectable } from '@nestjs/common';
import type { BorrowingComparison, ClientInput } from '@bp/shared';
import { Prisma } from '../generated/prisma/client.js';
import type { Scenario as ScenarioRow } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

interface ScenarioData {
  name: string;
  input: ClientInput;
  comparison: BorrowingComparison;
}

/** The only place that queries the Scenario table. Returns null when a row doesn't exist. */
@Injectable()
export class ScenariosRepository {
  constructor(private readonly prisma: PrismaService) {}

  findAll(): Promise<ScenarioRow[]> {
    return this.prisma.scenario.findMany({ orderBy: { updatedAt: 'desc' } });
  }

  findById(id: string): Promise<ScenarioRow | null> {
    return this.prisma.scenario.findUnique({ where: { id } });
  }

  create(data: ScenarioData): Promise<ScenarioRow> {
    return this.prisma.scenario.create({ data: toJsonData(data) });
  }

  async update(id: string, data: ScenarioData): Promise<ScenarioRow | null> {
    try {
      return await this.prisma.scenario.update({ where: { id }, data: toJsonData(data) });
    } catch (e) {
      if (isNotFound(e)) return null;
      throw e;
    }
  }

  async delete(id: string): Promise<boolean> {
    try {
      await this.prisma.scenario.delete({ where: { id } });
      return true;
    } catch (e) {
      if (isNotFound(e)) return false;
      throw e;
    }
  }
}

function toJsonData({ name, input, comparison }: ScenarioData) {
  return {
    name,
    input: input as unknown as Prisma.InputJsonValue,
    comparison: comparison as unknown as Prisma.InputJsonValue,
  };
}

/** Prisma's "record to update/delete not found" error. */
function isNotFound(e: unknown): boolean {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2025';
}
