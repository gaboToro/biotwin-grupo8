export interface PasswordHasher {
  hash(password: string): Promise<string>;
  // Sin hash (cuenta inexistente) hace el mismo trabajo y devuelve false
  verify(password: string, hash: string | undefined): Promise<boolean>;
}

export interface TokenIssuer {
  issue(userId: string): string;
}
