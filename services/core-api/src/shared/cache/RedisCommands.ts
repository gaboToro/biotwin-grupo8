// Lo único que usan las cachés; en las pruebas se reemplaza por un doble en memoria
export interface RedisCommands {
  get(key: string): Promise<string | null>;
  set(
    key: string,
    value: string,
    options: { expiration: { type: 'EX'; value: number } }
  ): Promise<unknown>;
  del(key: string): Promise<unknown>;
}
