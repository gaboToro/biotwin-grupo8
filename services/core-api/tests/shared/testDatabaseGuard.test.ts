import { assertTestDatabase } from '../integration/testDatabase';

describe('Protección de las pruebas de integración', () => {
  it('solo acepta bases cuyo nombre termine en _test', () => {
    const base = 'postgresql://user:pass@localhost:5432';
    expect(() => assertTestDatabase(`${base}/biotwin_db_test`)).not.toThrow();
    expect(() => assertTestDatabase(`${base}/biotwin_db`)).toThrow(/_test/);
    expect(() => assertTestDatabase(`${base}/biotwin_db?x=_test`)).toThrow(/_test/);
  });
});
