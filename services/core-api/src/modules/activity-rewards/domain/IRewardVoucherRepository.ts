import type { RewardVoucher } from './RewardVoucher';

export interface IRewardVoucherRepository {
  // Reserva el cupón, con un solo canje a la vez por paciente. `check` recibe los premios ya
  // canjeados esa semana; si lanza un error, no se guarda nada
  reserve(voucher: RewardVoucher, check: (redeemedRewardIds: string[]) => void): Promise<void>;
  markSent(voucherId: string): Promise<void>;
  // Devuelve el canje al paciente porque el código no se envió
  release(voucherId: string): Promise<void>;
}
