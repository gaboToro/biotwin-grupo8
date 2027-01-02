import { createServer, type IncomingHttpHeaders, type RequestListener, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { AiRagTwinEvaluator } from '../../src/modules/digital-twin/infrastructure/AiRagTwinEvaluator';
import { allZones } from './twinFakes';

const INPUT = {
  avgDailySteps: 7420,
  currentBiomarkers: [{ code: 'GLUCOSE' as const, value: 114, unit: 'mg/dL' }],
  history: [{ year: 2025, code: 'GLUCOSE' as const, value: 109 }],
};

describe('AiRagTwinEvaluator', () => {
  let server: Server;
  let logSpy: jest.SpyInstance;
  beforeEach(() => {
    logSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });
  afterEach(async () => {
    logSpy.mockRestore();
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  });

  async function start(listener: RequestListener, timeoutMs = 2_000) {
    server = createServer(listener);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
    return new AiRagTwinEvaluator({ baseUrl, timeoutMs });
  }
  const reply =
    (status: number, body: string): RequestListener =>
    (req, res) => {
      req.resume().on('end', () => res.writeHead(status).end(body));
    };

  it('envía solo los campos del contrato y cabeceras técnicas', async () => {
    let received: { route: string; headers: IncomingHttpHeaders; body: string };
    const evaluator = await start((req, res) => {
      const chunks: Buffer[] = [];
      req.on('data', (chunk: Buffer) => chunks.push(chunk));
      req.on('end', () => {
        const { url, method, headers } = req;
        received = { route: `${method} ${url}`, headers, body: Buffer.concat(chunks).toString() };
        res.end(JSON.stringify({ zones: allZones() }));
      });
    });
    await expect(evaluator.evaluate(INPUT)).resolves.toEqual(allZones());
    const { route, headers, body } = received!;
    expect(route).toBe('POST /internal/evaluate-twin');
    expect(headers['content-type']).toBe('application/json');
    expect(JSON.parse(body)).toEqual(INPUT);
    expect(Object.keys(headers).sort()).toEqual([
      'accept',
      'accept-encoding',
      'accept-language',
      'connection',
      'content-length',
      'content-type',
      'host',
      'sec-fetch-mode',
      'user-agent',
    ]);
  });

  const [heart, metabolism, kidneys, muscle] = allZones();
  it.each([
    ['422', 422, '{"detail":"GLUCOSE 114"}'],
    ['500', 500, 'error'],
    ['JSON inválido', 200, '{'],
    ['una zona repetida', 200, JSON.stringify({ zones: [heart, heart, kidneys, muscle] })],
    ['una zona faltante', 200, JSON.stringify({ zones: [heart, metabolism, kidneys] })],
    [
      'un campo obligatorio ausente',
      200,
      JSON.stringify({ zones: allZones({ HEART: { requiresDoctor: undefined } }) }),
    ],
  ])('con %s informa que no está disponible, sin registrar datos', async (_name, status, body) => {
    const evaluator = await start(reply(status, body));
    await expect(evaluator.evaluate(INPUT)).rejects.toMatchObject({
      kind: 'UNAVAILABLE',
      code: 'TWIN_UNAVAILABLE',
    });
    expect(logSpy).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(logSpy.mock.calls)).not.toMatch(/GLUCOSE|114|Resumen/);
  });

  it('no espera más del tiempo límite', async () => {
    const evaluator = await start(() => undefined, 100);
    await expect(evaluator.evaluate(INPUT)).rejects.toMatchObject({ code: 'TWIN_UNAVAILABLE' });
  });
});
