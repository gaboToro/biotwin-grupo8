import { createTestDatabase, migrate } from './testDatabase';

export default async function globalSetup(): Promise<void> {
  await createTestDatabase();
  migrate('up');
}
