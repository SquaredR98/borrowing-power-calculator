import { collectKnownNumbers, extractNumbers, findUnverifiedNumbers } from './verify-numbers.js';

describe('number guardrail', () => {
  const known = collectKnownNumbers(
    { maxBorrowing: 935_000, servicingLimit: 1_001_101.48, repayment: 5660.01, rate: 9.09 },
    ['{"changeVsCurrent":"+$38,000","maxBorrowing":"$973,000"}'],
  );

  it('extracts amounts, percentages and k/M suffixes', () => {
    expect(
      extractNumbers('Lender C: $935,000, 9.09%, about $1.1M or 935k').map((n) => n.value),
    ).toEqual([935_000, 9.09, 1_100_000, 935_000]);
  });

  it('accepts numbers copied from the scenario or a tool result', () => {
    expect(
      findUnverifiedNumbers('Lender A: $935,000 (DTI limit), repayment $5,660.01 at 9.09%.', known),
    ).toEqual([]);
    expect(findUnverifiedNumbers('It rises by $38,000 to $973,000.', known)).toEqual([]);
  });

  it('accepts whole-dollar and rounded (k/M) versions of exact figures', () => {
    expect(findUnverifiedNumbers('Servicing allows $1,001,101, roughly $1.0M.', known)).toEqual([]);
  });

  it('flags numbers the model made up or calculated itself', () => {
    expect(
      findUnverifiedNumbers('The difference is $66,101 and the total is $1,936,101.', known),
    ).toEqual(['$66,101', '$1,936,101']);
  });

  it('ignores small counts like dependants and years', () => {
    expect(findUnverifiedNumbers('With 2 dependants over 30 years.', known)).toEqual([]);
  });
});
