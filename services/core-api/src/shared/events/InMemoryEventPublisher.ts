import { describeError } from '../errors/describeError';

type Handler<Event> = (event: Event) => void | Promise<void>;

// Eventos internos dentro del mismo proceso, sin cola ni reintentos
export class InMemoryEventPublisher<Event extends { type: string }> {
  private readonly handlers = new Map<string, Array<Handler<Event>>>();

  subscribe<Type extends Event['type']>(
    type: Type,
    handler: Handler<Extract<Event, { type: Type }>>
  ): void {
    // publish solo entrega a cada handler los eventos de su tipo
    const registered = this.handlers.get(type) ?? [];
    this.handlers.set(type, [...registered, handler as Handler<Event>]);
  }

  // Nunca falla: lo que se anuncia ya ocurrió y no debe deshacerse
  async publish(event: Event): Promise<void> {
    for (const handler of this.handlers.get(event.type) ?? []) {
      try {
        await handler(event);
      } catch (error) {
        console.error('[events] Falló un suscriptor', { type: event.type, ...describeError(error) });
      }
    }
  }
}
