import { reportFilename } from './reports.service.js';

describe('reportFilename', () => {
  const at = new Date('2026-12-22T03:30:00Z');

  it('uses the scenario name and the Sydney date', () => {
    expect(reportFilename('Nguyen family', at)).toBe(
      'borrowing-power-nguyen-family-2026-12-22.pdf',
    );
  });

  it('works without a name', () => {
    expect(reportFilename(undefined, at)).toBe('borrowing-power-2026-12-22.pdf');
    expect(reportFilename('  ', at)).toBe('borrowing-power-2026-12-22.pdf');
  });

  it('removes anything unsafe for a file name or header', () => {
    expect(reportFilename('Smith "refi" / Ölsen\r\n', at)).toBe(
      'borrowing-power-smith-refi-lsen-2026-12-22.pdf',
    );
  });

  it('uses the Sydney date near midnight UTC', () => {
    // 14:00 UTC on the 22nd is 1 am on the 23rd in Sydney (AEDT, UTC+11).
    expect(reportFilename(undefined, new Date('2026-12-22T14:00:00Z'))).toBe(
      'borrowing-power-2026-12-23.pdf',
    );
  });
});
