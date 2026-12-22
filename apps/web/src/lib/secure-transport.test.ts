import { describe, expect, it } from 'vitest';

import { isSafeForSecrets } from './api';

describe('isSafeForSecrets', () => {
  it.each([
    ['https://borrowing-power-api.onrender.com/api', true],
    ['http://localhost:4000/api', true],
    ['http://127.0.0.1:4000/api', true],
    ['http://borrowing-power-api.onrender.com/api', false],
    ['http://192.168.1.20:4000/api', false],
    ['not a url', false],
  ])('%s → %s', (url, expected) => {
    expect(isSafeForSecrets(url)).toBe(expected);
  });
});
