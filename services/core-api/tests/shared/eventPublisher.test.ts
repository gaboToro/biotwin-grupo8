import { InMemoryEventPublisher } from '../../src/shared/events/InMemoryEventPublisher';

type TestEvent = { type: 'A'; id: string } | { type: 'B' };

describe('InMemoryEventPublisher', () => {
  it('avisa solo a los suscriptores del evento', async () => {
    const publisher = new InMemoryEventPublisher<TestEvent>();
    const onA = jest.fn();
    const onB = jest.fn();
    publisher.subscribe('A', onA);
    publisher.subscribe('B', onB);
    await publisher.publish({ type: 'A', id: '1' });
    expect(onA.mock.calls).toEqual([[{ type: 'A', id: '1' }]]);
    expect(onB).not.toHaveBeenCalled();
  });

  it('si un suscriptor falla, registra el error y avisa a los demás', async () => {
    const logSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const publisher = new InMemoryEventPublisher<TestEvent>();
    const last = jest.fn();
    publisher.subscribe('B', () => {
      throw new Error('dato privado');
    });
    publisher.subscribe('B', () => Promise.reject(new Error('dato privado')));
    publisher.subscribe('B', last);
    await expect(publisher.publish({ type: 'B' })).resolves.toBeUndefined();
    expect(last).toHaveBeenCalled();
    expect(logSpy).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(logSpy.mock.calls)).not.toContain('dato privado');
    logSpy.mockRestore();
  });
});
