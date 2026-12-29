import { createShutdown } from '../../src/shared/lifecycle/shutdown';

describe('createShutdown', () => {
  beforeEach(() => {
    jest.spyOn(console, 'info').mockImplementation(() => undefined);
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  it('cierra el servidor antes que las conexiones y solo una vez', async () => {
    const order: string[] = [];
    const exit = jest.fn();
    const shutdown = createShutdown({
      closeServer: async () => void order.push('server'),
      closeConnections: [async () => void order.push('postgres'), async () => void order.push('redis')],
      timeoutMs: 1000,
      exit,
    });
    await Promise.all([shutdown(), shutdown()]);
    expect(order).toEqual(['server', 'postgres', 'redis']);
    expect(exit.mock.calls).toEqual([[0]]);
  });

  it('cierra las demás conexiones aunque una falle y sale con código 1', async () => {
    const closeRedis = jest.fn(async () => undefined);
    const exit = jest.fn();
    await createShutdown({
      closeServer: async () => undefined,
      closeConnections: [() => Promise.reject(new Error('fallo')), closeRedis],
      timeoutMs: 1000,
      exit,
    })();
    expect(closeRedis).toHaveBeenCalled();
    expect(exit.mock.calls).toEqual([[1]]);
  });

  it('fuerza la salida si el cierre tarda demasiado', async () => {
    const exit = jest.fn();
    void createShutdown({
      closeServer: () => new Promise<void>(() => undefined),
      closeConnections: [],
      timeoutMs: 20,
      exit,
    })();
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(exit.mock.calls).toEqual([[1]]);
  });
});
