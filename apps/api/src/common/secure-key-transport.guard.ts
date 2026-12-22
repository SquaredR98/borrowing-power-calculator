import {
  HttpException,
  HttpStatus,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import type { Request } from 'express';

import { ANTHROPIC_KEY_HEADER } from '@bp/shared';

import { env } from '../config/env.js';

/**
 * In production, refuses a broker's API key that arrived over plain HTTP.
 *
 * Render and Vercel only serve HTTPS, so this never triggers when they're set up
 * correctly; it turns a misconfiguration (an http:// API address) into a clear
 * error instead of a key quietly travelling unencrypted. The web app has the
 * matching check, so a key isn't even sent to an http:// address.
 */
@Injectable()
export class SecureKeyTransportGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    if (env.NODE_ENV !== 'production') return true; // local development is http://localhost
    const request = context.switchToHttp().getRequest<Request>();
    if (!request.header(ANTHROPIC_KEY_HEADER)?.trim()) return true; // no key, nothing to protect
    if (isHttps(request)) return true;
    throw new HttpException(
      {
        statusCode: HttpStatus.BAD_REQUEST,
        code: 'insecure_transport',
        message: 'For your safety, API keys are only accepted over HTTPS.',
      },
      HttpStatus.BAD_REQUEST,
    );
  }
}

/**
 * True if the browser's connection was HTTPS. Behind Render's proxy the app itself
 * receives plain HTTP, so the original scheme comes from X-Forwarded-Proto, which the
 * proxy sets ("https", or a list like "https,http" when there are several hops).
 */
export function isHttps(request: {
  secure: boolean;
  header(name: string): string | undefined;
}): boolean {
  if (request.secure) return true;
  const proto = request.header('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
  return proto === 'https';
}
