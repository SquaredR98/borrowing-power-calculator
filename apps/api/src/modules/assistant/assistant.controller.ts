import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Post,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import type { z } from 'zod';

import {
  ANTHROPIC_KEY_HEADER,
  AssistantChatRequestSchema,
  type AssistantReply,
  type AssistantStatus,
} from '@bp/shared';

import { SecureKeyTransportGuard } from '../../common/secure-key-transport.guard.js';
import { AssistantService } from './assistant.service.js';
import { LlmErrorFilter } from './llm-error.filter.js';
import { LlmProviderFactory } from './llm-provider.factory.js';

type ChatBody = z.output<typeof AssistantChatRequestSchema>;

/** Empty or whitespace header → no key. The key is only passed along, never logged or stored. */
function readKey(header: string | undefined): string | undefined {
  const key = header?.trim();
  return key ? key : undefined;
}

/** /api/assistant: the "Ask about this scenario" chat. */
@Controller('assistant')
@UseFilters(LlmErrorFilter)
export class AssistantController {
  constructor(
    private readonly assistant: AssistantService,
    private readonly providers: LlmProviderFactory,
  ) {}

  /** Which models can answer right now (the UI uses this to enable the chat). */
  @Get('status')
  status(): Promise<AssistantStatus> {
    return this.providers.status();
  }

  /** Ask a question about a scenario. Optional header: the broker's own Anthropic key. */
  @Post('chat')
  @HttpCode(200)
  @UseGuards(SecureKeyTransportGuard)
  chat(
    @Body({ schema: AssistantChatRequestSchema }) body: ChatBody,
    @Headers(ANTHROPIC_KEY_HEADER) key?: string,
  ): Promise<AssistantReply> {
    return this.assistant.chat(body, readKey(key));
  }

  /** Check a broker's key before they start chatting (costs no tokens). */
  @Post('check-key')
  @HttpCode(200)
  @UseGuards(SecureKeyTransportGuard)
  async checkKey(@Headers(ANTHROPIC_KEY_HEADER) key?: string): Promise<{ valid: boolean }> {
    const apiKey = readKey(key);
    if (!apiKey) throw new BadRequestException('Send the key in the x-anthropic-api-key header');
    return { valid: await this.providers.checkKey(apiKey) };
  }
}
