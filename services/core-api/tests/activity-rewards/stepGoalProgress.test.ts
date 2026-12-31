import {
  addDays,
  isCalendarDate,
  todayInEcuador,
  weekDatesOf,
} from '../../src/modules/activity-rewards/domain/activityCalendar';
import { DailyActivity } from '../../src/modules/activity-rewards/domain/DailyActivity';
import { StepGoalProgress } from '../../src/modules/activity-rewards/domain/StepGoalProgress';

describe('Calendario de Ecuador', () => {
  it.each([
    ['18:59', '2026-12-30T23:59:59Z', '2026-12-30'],
    ['19:00', '2026-12-31T00:00:00Z', '2026-12-30'],
    ['23:59', '2026-12-31T04:59:59Z', '2026-12-30'],
    ['00:00', '2026-12-31T05:00:00Z', '2026-12-31'],
  ])('a las %s el día es el correcto', (_time, instant, expected) => {
    expect(todayInEcuador(new Date(instant))).toBe(expected);
  });

  const NEW_YEAR_WEEK = [
    '2026-12-28',
    '2026-12-29',
    '2026-12-30',
    '2026-12-31',
    '2027-01-01',
    '2027-01-02',
    '2027-01-03',
  ];
  it.each([
    ['lunes', '2026-12-28'],
    ['viernes de otro año', '2027-01-01'],
    ['domingo', '2027-01-03'],
  ])('la semana va de lunes a domingo aunque hoy sea %s', (_name, today) => {
    expect(weekDatesOf(today)).toEqual(NEW_YEAR_WEEK);
  });

  it('el lunes siguiente empieza otra semana', () => {
    expect(weekDatesOf('2027-01-04')[0]).toBe('2027-01-04');
  });

  it('suma días cruzando meses y años', () => {
    expect(addDays('2027-01-03', -6)).toBe('2026-12-28');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  });

  it.each(['2026-02-30', '2026-13-01', '2026-1-5', '30-12-2026', '2026-12-30T10:00:00Z', ''])(
    'no acepta la fecha %j',
    (value) => {
      expect(isCalendarDate(value)).toBe(false);
    }
  );
});

describe('DailyActivity', () => {
  const TODAY = '2026-12-30';
  const create = (overrides: object = {}) =>
    DailyActivity.create({ date: TODAY, steps: 100, sleepHours: null, ...overrides }, TODAY);

  it.each([
    { date: '2026-12-24' },
    { steps: 0 },
    { steps: 100_000 },
    { sleepHours: 0 },
    { sleepHours: 24 },
  ])('acepta %j', (overrides) => {
    expect(create(overrides)).toMatchObject(overrides);
  });

  it.each([
    [{ date: '2026-12-31' }, 'INVALID_ACTIVITY_DATE'],
    [{ date: '2026-12-23' }, 'INVALID_ACTIVITY_DATE'],
    [{ date: '2026-02-30' }, 'INVALID_ACTIVITY_DATE'],
    [{ steps: -1 }, 'VALIDATION_ERROR'],
    [{ steps: 100_001 }, 'VALIDATION_ERROR'],
    [{ steps: 10.5 }, 'VALIDATION_ERROR'],
    [{ steps: Number.NaN }, 'VALIDATION_ERROR'],
    [{ sleepHours: -0.5 }, 'VALIDATION_ERROR'],
    [{ sleepHours: 24.1 }, 'VALIDATION_ERROR'],
    [{ sleepHours: Number.NaN }, 'VALIDATION_ERROR'],
  ])('rechaza %j con %s', (overrides, code) => {
    expect(() => create(overrides)).toThrow(expect.objectContaining({ kind: 'VALIDATION', code }));
  });
});

describe('StepGoalProgress', () => {
  const TODAY = '2027-01-01'; // viernes

  it('empieza en cero sin actividad', () => {
    expect(StepGoalProgress.create({}, TODAY)).toMatchObject({
      todaySteps: 0,
      remainingSteps: 8000,
      estimatedMinutesLeft: 85,
      completedDays: 0,
      rewardsUnlocked: false,
    });
  });

  it.each([
    [7420, 580, 7, 0],
    [7999, 1, 1, 0],
    [8000, 0, 0, 1],
    [12000, 0, 0, 1],
  ])('con %d pasos faltan %d', (steps, remainingSteps, estimatedMinutesLeft, completedDays) => {
    expect(StepGoalProgress.create({ [TODAY]: steps }, TODAY)).toMatchObject({
      todaySteps: steps,
      remainingSteps,
      estimatedMinutesLeft,
      completedDays,
    });
  });

  it.each([
    [4, false],
    [5, true],
    [7, true],
  ])('con %d días cumplidos, premios desbloqueados: %s', (days, unlocked) => {
    const steps = Object.fromEntries(
      weekDatesOf(TODAY)
        .slice(0, days)
        .map((date) => [date, 8000])
    );
    const progress = StepGoalProgress.create(steps, TODAY);
    expect(progress.completedDays).toBe(days);
    expect(progress.rewardsUnlocked).toBe(unlocked);
  });

  it('ignora los días de otra semana', () => {
    const progress = StepGoalProgress.create({ '2026-12-27': 9000, '2027-01-04': 9000 }, TODAY);
    expect(progress.completedDays).toBe(0);
  });

  it('marca los días cumplidos y cuál es hoy', () => {
    const { weekDays } = StepGoalProgress.create({ '2026-12-28': 8000, [TODAY]: 100 }, TODAY);
    expect(weekDays.map(({ day, done, isToday }) => [day, done, isToday])).toEqual([
      ['Lun', true, false],
      ['Mar', false, false],
      ['Mié', false, false],
      ['Jue', false, false],
      ['Vie', false, true],
      ['Sáb', false, false],
      ['Dom', false, false],
    ]);
  });
});
