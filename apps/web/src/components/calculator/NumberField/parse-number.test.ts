import { describe, expect, it } from 'vitest';

import { parseNumber } from '.';

describe('psrseNumber', () => {
  it(`reads "$1200" as 1200`, () => expect(parseNumber('$1,200')).toBe(1200));
  it('ignore spaces', () => expect(parseNumber(' 12 000')).toBe(12000));
  it('treats blank as undefined', () => expect(parseNumber('')).toBeUndefined());
  it('turns junk into NaN', () => expect(parseNumber('abc')).toBeNaN());
});
