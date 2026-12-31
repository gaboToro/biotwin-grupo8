import { createServer, type Server, type Socket } from 'node:net';
import type { AddressInfo } from 'node:net';
import { createTransport } from 'nodemailer';
import { REWARD_CATALOG } from '../../src/modules/activity-rewards/domain/RewardCatalogItem';
import {
  createGmailTransport,
  SmtpRewardMailer,
} from '../../src/modules/activity-rewards/infrastructure/SmtpRewardMailer';

const EMAIL = {
  to: 'maria.castro@salud.ec',
  reward: REWARD_CATALOG[0]!,
  code: 'BT-7K4M-XQ9P',
  expiresAt: new Date('2027-01-31T03:00:00Z'), // 30 de enero a las 22:00 en Ecuador
};
const FROM = 'biotwin@gmail.com';

describe('Contenido del correo', () => {
  async function render(to = EMAIL.to) {
    const transport = createTransport({ jsonTransport: true });
    const send = jest.spyOn(transport, 'sendMail');
    await new SmtpRewardMailer(transport, { from: FROM, timeoutMs: 1_000 }).send({ ...EMAIL, to });
    const { message, envelope } = (await send.mock.results[0]!.value) as {
      message: string;
      envelope: object;
    };
    return { message: JSON.parse(message), envelope };
  }

  it('incluye premio, patrocinador, código y vencimiento en hora de Ecuador', async () => {
    const { message, envelope } = await render();
    expect(message.from).toEqual({ name: 'BioTwin', address: FROM });
    expect(message.to).toEqual([{ name: '', address: EMAIL.to }]);
    expect(envelope).toEqual({ from: FROM, to: [EMAIL.to] });
    expect(message.subject).toBe('Tu código BioTwin: 10 % en zapatos para caminar');
    for (const body of [message.text, message.html]) {
      expect(body).toContain('10 % en zapatos para caminar');
      expect(body).toContain('Ofrecido por Andar');
      expect(body).toContain('BT-7K4M-XQ9P');
      expect(body).toContain('30 de enero de 2027');
    }
  });

  it('no incluye datos de salud ni del paciente', async () => {
    const { message } = await render();
    const content = `${message.subject} ${message.text} ${message.html}`;
    expect(content).not.toMatch(/pasos|meta|racha|examen|glucosa|presi[oó]n|sueño|8[.,]?000/i);
    expect(content).not.toContain('maria');
  });

  it('no envía nada si la dirección esconde varios destinatarios', async () => {
    await expect(render('a@salud.ec,b@otro.ec')).rejects.toMatchObject({ code: 'EENVELOPE' });
  });
});

describe('Conexión con Gmail', () => {
  it('usa TLS en el puerto 465 y verifica el certificado', () => {
    const { options } = createGmailTransport({ user: FROM, password: 'clave' });
    expect(options).toMatchObject({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: { user: FROM, pass: 'clave' },
    });
    expect(options).not.toHaveProperty('tls');
  });
});

// Servidor SMTP mínimo y local: responde a cada comando con `reply`
describe('Fallos del servidor', () => {
  let server: Server;
  const sockets = new Set<Socket>();
  afterEach(async () => {
    sockets.forEach((socket) => socket.destroy());
    await new Promise((resolve) => server.close(resolve));
  });

  async function start(greeting: string | undefined, reply: (line: string) => string) {
    server = createServer((socket) => {
      sockets.add(socket);
      socket.on('error', () => undefined).on('close', () => sockets.delete(socket));
      if (greeting) socket.write(greeting);
      socket.on('data', (data) => {
        socket.write(reply(data.toString()));
      });
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as AddressInfo;
    const transport = createTransport({ host: '127.0.0.1', port, secure: false, ignoreTLS: true });
    return new SmtpRewardMailer(transport, { from: FROM, timeoutMs: 300 });
  }

  it('falla si el servidor rechaza al destinatario', async () => {
    const mailer = await start('220 local\r\n', (line) =>
      line.startsWith('RCPT') ? '550 no existe\r\n' : '250 ok\r\n'
    );
    await expect(mailer.send(EMAIL)).rejects.toMatchObject({ code: 'EENVELOPE' });
  });

  it('al agotarse el tiempo cancela el envío y cierra la conexión', async () => {
    const mailer = await start(undefined, () => '');
    const startedAt = Date.now();
    await expect(mailer.send(EMAIL)).rejects.toMatchObject({ code: 'EABORT' });
    expect(Date.now() - startedAt).toBeLessThan(2_000);
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(sockets.size).toBe(0);
  });
});
