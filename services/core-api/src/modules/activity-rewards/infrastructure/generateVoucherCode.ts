import { randomInt } from 'node:crypto';

// Sin 0/O ni 1/I, que se confunden al leerlos o dictarlos
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const randomBlock = () =>
  Array.from({ length: 4 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');

// Por ejemplo BT-7K4M-XQ9P: aleatorio, no revela nada del paciente
export const generateVoucherCode = (): string => `BT-${randomBlock()}-${randomBlock()}`;
