import { createHash, timingSafeEqual } from 'node:crypto';
import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';

import { ADMIN_TOKEN_HEADER } from '@bp/shared';

import { env } from '../config/env.js';

/**
 * Lets a request through only if it carries the server's ADMIN_TOKEN in the
 * `x-admin-token` header. Put it on routes that change data: `@UseGuards(AdminTokenGuard)`.
 *
 *   no ADMIN_TOKEN configured → 403 (admin editing is off by default)
 *   missing or wrong token    → 401
 *   correct token             → allowed
 *
 * The token is never logged or echoed.
 */
@Injectable()
export class AdminTokenGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const expected = env.ADMIN_TOKEN;
    if (!expected) {
      throw new ForbiddenException('Admin editing is disabled: no ADMIN_TOKEN is configured');
    }

    const request = context.switchToHttp().getRequest<Request>();
    const provided = request.header(ADMIN_TOKEN_HEADER)?.trim();
    if (!provided || !tokensMatch(provided, expected)) {
      throw new UnauthorizedException('Invalid admin token');
    }
    return true;
  }
}

/**
 * Compares in constant time, so response timing can't reveal how much of a guess was right.
 * Both sides are hashed first because timingSafeEqual needs equal-length inputs.
 */
export function tokensMatch(provided: string, expected: string): boolean {
  const a = createHash('sha256').update(provided).digest();
  const b = createHash('sha256').update(expected).digest();
  return timingSafeEqual(a, b);
}
