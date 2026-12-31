import type { RewardEmail } from '../application/ports';

const ecuadorDate = new Intl.DateTimeFormat('es-EC', {
  timeZone: 'America/Guayaquil',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

// Sin datos de salud ni nombre del paciente: el correo no debe revelar por qué lo recibe
export function buildRewardEmailContent({ reward, code, expiresAt }: RewardEmail) {
  const expiration = ecuadorDate.format(expiresAt);
  return {
    subject: `Tu código BioTwin: ${reward.title}`,
    text: [
      '¡Aquí está tu premio!',
      '',
      reward.title,
      reward.sponsor,
      '',
      `Código: ${code}`,
      `Válido hasta el ${expiration}.`,
      '',
      'Muestra este código para usar tu premio. No lo compartas.',
    ].join('\n'),
    // Los datos salen del catálogo y del generador de códigos: nunca los escribe un usuario
    html: `<!DOCTYPE html>
<html lang="es">
  <body style="font-family: Arial, sans-serif; color: #1f2933; line-height: 1.5">
    <h1 style="font-size: 20px">¡Aquí está tu premio!</h1>
    <p><strong>${reward.title}</strong><br>${reward.sponsor}</p>
    <p style="font-size: 24px; font-weight: bold; letter-spacing: 2px">${code}</p>
    <p>Válido hasta el ${expiration}.</p>
    <p>Muestra este código para usar tu premio. No lo compartas.</p>
  </body>
</html>`,
  };
}
