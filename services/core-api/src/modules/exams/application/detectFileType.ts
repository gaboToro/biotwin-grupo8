import type { ExamFileType } from '../domain/MedicalExamDocument';

const SIGNATURES: ReadonlyArray<[ExamFileType, Buffer]> = [
  ['PDF', Buffer.from('%PDF-')],
  ['JPG', Buffer.from([0xff, 0xd8, 0xff])],
  ['PNG', Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])],
];

// Por los primeros bytes: la extensión y el MIME los elige quien envía el archivo
export function detectFileType(content: Buffer): ExamFileType | undefined {
  return SIGNATURES.find(([, signature]) =>
    content.subarray(0, signature.length).equals(signature)
  )?.[0];
}
