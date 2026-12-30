import { TargetRange } from '../../src/modules/exams/domain/TargetRange';

describe('TargetRange', () => {
  it.each([
    [{ from: 70, below: 100 }, 69.9, false],
    [{ from: 70, below: 100 }, 70, true],
    [{ from: 70, below: 100 }, 99.9, true],
    [{ from: 70, below: 100 }, 100, false],
    [{ from: 0.6, upTo: 1.1 }, 1.1, true],
    [{ from: 0.6, upTo: 1.1 }, 1.11, false],
    [{ below: 150 }, 1, true],
    [{ below: 150 }, 150, false],
  ])('%j con %d: %s', (limits, value, expected) => {
    expect(TargetRange.create(limits).contains(value)).toBe(expected);
  });
});
