import { AppError } from '../../../shared/errors/AppError';
import { describeError } from '../../../shared/errors/describeError';
import { UnauthenticatedError } from '../../../shared/errors/UnauthenticatedError';
import { todayInEcuador, weekDatesOf } from '../../../shared/time/activityCalendar';
import { RewardLockedError, RewardNotFoundError } from '../domain/errors';
import type { IActivityRepository } from '../domain/IActivityRepository';
import type { IRewardVoucherRepository } from '../domain/IRewardVoucherRepository';
import { REWARD_CATALOG } from '../domain/RewardCatalogItem';
import { assertCanRedeem, RewardVoucher, VOUCHER_VALIDITY_DAYS } from '../domain/RewardVoucher';
import { StepGoalProgress } from '../domain/StepGoalProgress';
import type { RewardEmail, RewardMailer, RewardRecipients } from './ports';

interface Dependencies {
  activities: IActivityRepository;
  vouchers: IRewardVoucherRepository;
  recipients: RewardRecipients;
  mailer: RewardMailer;
  generateCode: () => string;
  generateId: () => string;
  now: () => Date;
}

// Respuesta de POST /rewards/redeem (DOC-09). El código llega solo por correo
interface RedeemedReward {
  sentToEmail: string;
  expiresInDays: number;
  message: string;
}

export class RedeemWeeklyRewardUseCase {
  constructor(private readonly deps: Dependencies) {}

  async execute(patientId: string, rewardId: string): Promise<RedeemedReward> {
    const reward = REWARD_CATALOG.find(({ id }) => id === rewardId);
    if (!reward) {
      throw new RewardNotFoundError();
    }
    const recipient = await this.deps.recipients.find(patientId);
    if (!recipient) {
      throw new UnauthenticatedError();
    }
    const now = this.deps.now();
    await this.assertGoalReached(patientId, todayInEcuador(now));

    const voucher = RewardVoucher.reserve({
      id: this.deps.generateId(),
      patientId,
      rewardId,
      code: this.deps.generateCode(),
      now,
    });
    await this.deps.vouchers.reserve(voucher, (redeemed) =>
      assertCanRedeem(rewardId, redeemed, recipient.hasPlus)
    );
    // La reserva ya está confirmada: el envío no mantiene abierta ninguna transacción
    const { code, expiresAt } = voucher;
    await this.sendOrRelease(voucher.id, { to: recipient.email, reward, code, expiresAt });
    return {
      sentToEmail: recipient.email,
      expiresInDays: VOUCHER_VALIDITY_DAYS,
      message: `Enviamos tu código a ${recipient.email}. La marca solo recibe el código, no tus datos de salud.`,
    };
  }

  // Se lee del repositorio y no de la caché, que podría estar desactualizada
  private async assertGoalReached(patientId: string, today: string): Promise<void> {
    const week = weekDatesOf(today);
    const steps = await this.deps.activities.findSteps(patientId, week[0], week[6]);
    if (!StepGoalProgress.create(steps, today).rewardsUnlocked) {
      throw new RewardLockedError();
    }
  }

  private async sendOrRelease(voucherId: string, email: RewardEmail): Promise<void> {
    try {
      await this.deps.mailer.send(email);
    } catch (cause) {
      console.error('[rewards] No se pudo enviar el correo', describeError(cause));
      // Si tampoco se puede liberar, la reserva deja de contar por sí sola en unos minutos
      await this.deps.vouchers.release(voucherId).catch((error: unknown) => {
        console.error('[rewards] No se pudo liberar la reserva', describeError(error));
      });
      throw new AppError(
        'UNAVAILABLE',
        'EMAIL_UNAVAILABLE',
        'No pudimos enviar tu código. Tu premio sigue disponible: inténtalo de nuevo en unos minutos.',
        { cause }
      );
    }
    // El paciente ya tiene su código: un fallo aquí no debe mostrarse como error
    await this.deps.vouchers.markSent(voucherId).catch((error: unknown) => {
      console.error('[rewards] Correo enviado sin confirmar el canje', describeError(error));
    });
  }
}
