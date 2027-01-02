import { describeError } from '../errors/describeError';

interface OptionalRedisOptions {
  timeoutMs: number;
  unavailableMessage: string;
}

// Redis es opcional: si falla o tarda, se sigue sin él y se avisa una vez por caída
export class OptionalRedis {
  private failing = false;

  constructor(private readonly options: OptionalRedisOptions) {}

  // undefined si el comando no se completó
  async attempt<T>(command: () => Promise<T>): Promise<T | undefined> {
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => reject(new Error('Redis no respondió a tiempo')), this.options.timeoutMs);
    });
    try {
      const result = await Promise.race([command(), timeout]);
      this.failing = false;
      return result;
    } catch (error) {
      if (!this.failing) {
        this.failing = true;
        console.error(this.options.unavailableMessage, describeError(error));
      }
      return undefined;
    } finally {
      clearTimeout(timer);
    }
  }
}
