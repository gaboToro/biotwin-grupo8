import { createTransport } from 'nodemailer';
import type { RewardEmail, RewardMailer } from '../application/ports';
import { buildRewardEmailContent } from './rewardEmailContent';

interface MailTransport {
  sendMail(message: object): Promise<unknown>;
}

interface SmtpCredentials {
  user: string;
  password: string;
}

export function createGmailTransport({ user, password }: SmtpCredentials) {
  return createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true, // TLS desde el inicio, con verificación del certificado
    auth: { user, pass: password },
  });
}

export class SmtpRewardMailer implements RewardMailer {
  constructor(
    private readonly transport: MailTransport,
    private readonly options: { from: string; timeoutMs: number }
  ) {}

  async send(email: RewardEmail): Promise<void> {
    await this.transport.sendMail({
      // Gmail reemplaza cualquier remitente distinto de la cuenta
      from: { name: 'BioTwin', address: this.options.from },
      // Como objeto: un texto podría interpretarse como varias direcciones
      to: { name: '', address: email.to },
      ...buildRewardEmailContent(email),
      // Cancela el envío y cierra la conexión, para que el correo no salga después
      signal: AbortSignal.timeout(this.options.timeoutMs),
    });
  }
}

// Sin credenciales el servicio funciona, pero cada canje informa que no hay correo
export class DisabledRewardMailer implements RewardMailer {
  async send(): Promise<void> {
    throw new Error('Correo no configurado');
  }
}
