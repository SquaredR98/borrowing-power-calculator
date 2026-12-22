import { HttpException, type ExecutionContext } from '@nestjs/common';

import { env } from '../config/env.js';
import { isHttps, SecureKeyTransportGuard } from './secure-key-transport.guard.js';

/** A fake request with the given headers (lower-case names). */
function contextWith(headers: Record<string, string>, secure = false): ExecutionContext {
  const request = { secure, header: (name: string) => headers[name.toLowerCase()] };
  return { switchToHttp: () => ({ getRequest: () => request }) } as unknown as ExecutionContext;
}

const KEY = { 'x-anthropic-api-key': 'sk-ant-test' };

describe('SecureKeyTransportGuard', () => {
  const guard = new SecureKeyTransportGuard();
  const original = env.NODE_ENV;
  afterEach(() => {
    env.NODE_ENV = original;
  });

  it('refuses a key over plain HTTP in production, without echoing it', () => {
    env.NODE_ENV = 'production';
    try {
      guard.canActivate(contextWith({ ...KEY, 'x-forwarded-proto': 'http' }));
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(HttpException);
      const body = (e as HttpException).getResponse();
      expect(body).toMatchObject({ statusCode: 400, code: 'insecure_transport' });
      expect(JSON.stringify(body)).not.toContain('sk-ant-test');
    }
  });

  it('accepts a key over HTTPS behind the proxy in production', () => {
    env.NODE_ENV = 'production';
    expect(guard.canActivate(contextWith({ ...KEY, 'x-forwarded-proto': 'https' }))).toBe(true);
  });

  it('lets requests without a key through (nothing to protect)', () => {
    env.NODE_ENV = 'production';
    expect(guard.canActivate(contextWith({ 'x-forwarded-proto': 'http' }))).toBe(true);
  });

  it('allows plain HTTP in development (http://localhost)', () => {
    env.NODE_ENV = 'development';
    expect(guard.canActivate(contextWith(KEY))).toBe(true);
  });
});

describe('isHttps', () => {
  it('trusts a direct TLS connection', () => {
    expect(isHttps({ secure: true, header: () => undefined })).toBe(true);
  });

  it.each([
    ['https', true],
    ['HTTPS', true],
    ['https,http', true],
    ['http', false],
    ['http,https', false],
  ])('X-Forwarded-Proto "%s" → %s (the first entry is the browser\'s)', (proto, expected) => {
    expect(isHttps({ secure: false, header: () => proto })).toBe(expected);
  });

  it('treats a missing header as not HTTPS', () => {
    expect(isHttps({ secure: false, header: () => undefined })).toBe(false);
  });
});
