// Resumen para logs sin `message`: puede contener correos, cédulas o credenciales
export function describeError(error: unknown) {
  if (!(error instanceof Error)) {
    return { name: typeof error };
  }
  const { code } = error as NodeJS.ErrnoException;
  const frames = error.stack?.split('\n').filter((line) => /^\s+at /.test(line));
  return { name: error.name, code, stack: frames?.join('\n') };
}
