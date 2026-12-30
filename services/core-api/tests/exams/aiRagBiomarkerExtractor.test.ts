import { createServer, type IncomingHttpHeaders, type RequestListener, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { AiRagBiomarkerExtractor } from '../../src/modules/exams/infrastructure/AiRagBiomarkerExtractor';
import { DOC_09_BIOMARKERS, JPG, PDF, PNG } from './fakes';

describe('AiRagBiomarkerExtractor', () => {
  let server: Server | undefined;
  let logSpy: jest.SpyInstance;

  beforeEach(() => {
    logSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });
  afterEach(async () => {
    logSpy.mockRestore();
    server?.closeAllConnections();
    await new Promise((resolve) => (server ? server.close(resolve) : resolve(undefined)));
    server = undefined;
  });

  async function start(listener: RequestListener, timeoutMs = 2_000) {
    server = createServer(listener);
    await new Promise<void>((resolve) => server!.listen(0, '127.0.0.1', resolve));
    const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
    return new AiRagBiomarkerExtractor({ baseUrl, timeoutMs });
  }

  const reply =
    (status: number, body: string): RequestListener =>
    (req, res) => {
      req.resume().on('end', () => {
        res.writeHead(status, { 'Content-Type': 'application/json' }).end(body);
      });
    };

  it.each([
    ['PDF', PDF, 'exam.pdf', 'application/pdf'],
    ['JPG', JPG, 'exam.jpg', 'image/jpeg'],
    ['PNG', PNG, 'exam.png', 'image/png'],
  ] as const)('envía %s con nombre neutro y su tipo real', async (fileType, content, name, mime) => {
    let received: { url?: string; method?: string; headers: IncomingHttpHeaders; body: Buffer };
    const extractor = await start((req, res) => {
      const chunks: Buffer[] = [];
      req.on('data', (chunk: Buffer) => chunks.push(chunk));
      req.on('end', () => {
        const { url, method, headers } = req;
        received = { url, method, headers, body: Buffer.concat(chunks) };
        res.end(JSON.stringify({ biomarkers: DOC_09_BIOMARKERS }));
      });
    });

    await expect(extractor.extract({ content, fileType })).resolves.toEqual(DOC_09_BIOMARKERS);
    const { url, method, headers, body } = received!;
    expect([method, url]).toEqual(['POST', '/internal/extract-biomarkers']);
    expect(body.toString('latin1')).toContain(`name="file"; filename="${name}"`);
    expect(body.toString('latin1')).toContain(`Content-Type: ${mime}`);
    expect(body.includes(content)).toBe(true);
    expect(body.toString('latin1').match(/Content-Disposition/g)).toHaveLength(1);
    // Solo cabeceras técnicas: nada que identifique al paciente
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

  it('devuelve la lista vacía tal cual', async () => {
    const extractor = await start(reply(200, '{"biomarkers":[]}'));
    await expect(extractor.extract({ content: PDF, fileType: 'PDF' })).resolves.toEqual([]);
  });

  it.each([400, 413, 415])('traduce %d a examen ilegible', async (status) => {
    const extractor = await start(reply(status, '{"detail":"secreto"}'));
    await expect(extractor.extract({ content: PDF, fileType: 'PDF' })).rejects.toMatchObject({
      code: 'EXAM_UNREADABLE',
    });
  });

  it.each([
    ['un 500', 500, '{"detail":"secreto"}'],
    ['un 422', 422, '{"detail":"secreto"}'],
    ['un 404', 404, '{"detail":"secreto"}'],
    ['JSON inválido', 200, 'secreto'],
    ['otra forma', 200, '{"values":["secreto"]}'],
    ['un valor nulo', 200, '{"biomarkers":[{"code":"GLUCOSE","value":null,"unit":"secreto"}]}'],
  ])('trata %s como servicio no disponible, sin registrar el cuerpo', async (_name, status, body) => {
    const extractor = await start(reply(status, body));
    await expect(extractor.extract({ content: PDF, fileType: 'PDF' })).rejects.toMatchObject({
      kind: 'UNAVAILABLE',
      code: 'EXAM_ANALYSIS_UNAVAILABLE',
    });
    expect(logSpy).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(logSpy.mock.calls)).not.toContain('secreto');
  });

  it('no sigue redirecciones', async () => {
    const paths: Array<string | undefined> = [];
    const extractor = await start((req, res) => {
      paths.push(req.url);
      req.resume().on('end', () => res.writeHead(307, { Location: '/otro' }).end());
    });
    await expect(extractor.extract({ content: PDF, fileType: 'PDF' })).rejects.toMatchObject({
      code: 'EXAM_ANALYSIS_UNAVAILABLE',
    });
    expect(paths).toEqual(['/internal/extract-biomarkers']);
  });

  it.each([
    ['no responde', () => undefined],
    [
      'deja la respuesta a medias',
      (_req, res) => void res.writeHead(200).write('{"biomarkers":'),
    ],
  ] as Array<[string, RequestListener]>)('agota el tiempo si %s', async (_name, listener) => {
    const extractor = await start(listener, 100);
    await expect(extractor.extract({ content: PDF, fileType: 'PDF' })).rejects.toMatchObject({
      code: 'EXAM_ANALYSIS_UNAVAILABLE',
    });
  });

  it('trata un servicio caído como no disponible', async () => {
    const extractor = new AiRagBiomarkerExtractor({ baseUrl: 'http://127.0.0.1:1', timeoutMs: 2_000 });
    await expect(extractor.extract({ content: PDF, fileType: 'PDF' })).rejects.toMatchObject({
      code: 'EXAM_ANALYSIS_UNAVAILABLE',
    });
  });
});
