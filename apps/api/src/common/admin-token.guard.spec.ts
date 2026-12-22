import { ForbiddenException, UnauthorizedException, type ExecutionContext } from '@nestjs/common';

import { env } from '../config/env.js';
import { AdminTokenGuard, tokensMatch } from './admin-token.guard.js';

const TOKEN = 'a-long-test-admin-token-123';

/** A fake request context carrying the given x-admin-token header (or none). */
function contextWith(header?: string): ExecutionContext {
  const request = { header: (name: string) => (name === 'x-admin-token' ? header : undefined) };
  return { switchToHttp: () => ({ getRequest: () => request }) } as unknown as ExecutionContext;
}

describe('AdminTokenGuard', () => {
  const guard = new AdminTokenGuard();
  const original = env.ADMIN_TOKEN;
  afterEach(() => {
    env.ADMIN_TOKEN = original;
  });

  it('refuses everything (403) when no ADMIN_TOKEN is configured', () => {
    env.ADMIN_TOKEN = undefined;
    expect(() => guard.canActivate(contextWith(TOKEN))).toThrow(ForbiddenException);
  });

  it('rejects a missing token (401)', () => {
    env.ADMIN_TOKEN = TOKEN;
    expect(() => guard.canActivate(contextWith(undefined))).toThrow(UnauthorizedException);
  });

  it('rejects a wrong token (401), including a prefix of the right one', () => {
    env.ADMIN_TOKEN = TOKEN;
    expect(() => guard.canActivate(contextWith('wrong-token'))).toThrow(UnauthorizedException);
    expect(() => guard.canActivate(contextWith(TOKEN.slice(0, -1)))).toThrow(UnauthorizedException);
  });

  it('allows the correct token (surrounding spaces ignored)', () => {
    env.ADMIN_TOKEN = TOKEN;
    expect(guard.canActivate(contextWith(`  ${TOKEN}  `))).toBe(true);
  });

  it('never puts the token in the error message', () => {
    env.ADMIN_TOKEN = TOKEN;
    try {
      guard.canActivate(contextWith('wrong-token'));
    } catch (e) {
      expect((e as Error).message).not.toContain(TOKEN);
      expect((e as Error).message).not.toContain('wrong-token');
    }
  });
});

describe('tokensMatch', () => {
  it('matches only identical strings', () => {
    expect(tokensMatch('abc', 'abc')).toBe(true);
    expect(tokensMatch('abc', 'abd')).toBe(false);
    expect(tokensMatch('abc', 'abcd')).toBe(false); // different lengths are fine (hashed first)
  });
});
