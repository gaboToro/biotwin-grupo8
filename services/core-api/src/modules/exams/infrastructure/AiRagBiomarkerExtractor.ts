import { z } from 'zod';
import { describeError } from '../../../shared/errors/describeError';
import { examAnalysisUnavailable, examUnreadable } from '../application/errors';
import type { BiomarkerExtractor, ExamFile, ExtractedBiomarker } from '../application/ports';
import type { ExamFileType } from '../domain/MedicalExamDocument';

// Nombre neutro: el original puede contener datos del paciente
const UPLOAD_AS: Record<ExamFileType, { name: string; mime: string }> = {
  PDF: { name: 'exam.pdf', mime: 'application/pdf' },
  JPG: { name: 'exam.jpg', mime: 'image/jpeg' },
  PNG: { name: 'exam.png', mime: 'image/png' },
};

// ai-rag-api responde así cuando el problema es el archivo
const REJECTED_FILE_STATUSES = [400, 413, 415];

const responseSchema = z.object({
  biomarkers: z.array(
    z.object({ code: z.string(), value: z.union([z.number(), z.string()]), unit: z.string() })
  ),
});

interface AiRagOptions {
  baseUrl: string;
  timeoutMs: number;
}

export class AiRagBiomarkerExtractor implements BiomarkerExtractor {
  private readonly url: string;

  constructor(private readonly options: AiRagOptions) {
    this.url = `${options.baseUrl.replace(/\/+$/, '')}/internal/extract-biomarkers`;
  }

  async extract({ content, fileType }: ExamFile): Promise<ExtractedBiomarker[]> {
    const { name, mime } = UPLOAD_AS[fileType];
    const body = new FormData();
    body.append('file', new Blob([new Uint8Array(content)], { type: mime }), name);

    let status: number | undefined;
    try {
      const response = await fetch(this.url, {
        method: 'POST',
        body,
        redirect: 'error',
        // También limita la lectura de la respuesta
        signal: AbortSignal.timeout(this.options.timeoutMs),
      });
      status = response.status;
      if (status === 200) {
        return responseSchema.parse(await response.json()).biomarkers;
      }
      // Sin leer el cuerpo, que podría traer datos del examen
      await response.body?.cancel();
    } catch (error) {
      throw unavailable(status, error);
    }
    throw REJECTED_FILE_STATUSES.includes(status) ? examUnreadable() : unavailable(status);
  }
}

function unavailable(status: number | undefined, error?: unknown) {
  // fetch guarda en `cause` el motivo real, como ECONNREFUSED
  const cause = error instanceof Error ? (error.cause ?? error) : undefined;
  console.error('[exams] ai-rag-api no disponible', { status, ...(cause ? describeError(cause) : {}) });
  return examAnalysisUnavailable({ cause: error });
}
