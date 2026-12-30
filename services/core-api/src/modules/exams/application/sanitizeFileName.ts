import { MAX_FILE_NAME_LENGTH, type ExamFileType } from '../domain/MedicalExamDocument';

// Nombre para mostrar: sin rutas ni caracteres invisibles, y recortado sin perder la extensión
export function sanitizeFileName(original: string, fileType: ExamFileType): string {
  const name = (original.split(/[/\\]/).at(-1) ?? '')
    .replace(/[\p{Cc}\p{Cf}]/gu, '') // Cf incluye marcas que invierten el orden del texto
    .normalize('NFC')
    .trim();
  if (!name) {
    return `examen.${fileType.toLowerCase()}`;
  }
  if (name.length <= MAX_FILE_NAME_LENGTH) {
    return name;
  }
  const extension = /\.[^.]{1,10}$/.exec(name)?.[0] ?? '';
  const base = name
    .slice(0, MAX_FILE_NAME_LENGTH - extension.length)
    .replace(/[\uD800-\uDBFF]$/, ''); // mitad de un emoji cortado
  return base + extension;
}
