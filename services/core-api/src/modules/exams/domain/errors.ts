// Lectura o examen que no puede clasificarse con seguridad.
// `message` es para el equipo, no para el paciente, y nunca incluye valores clínicos
export class InvalidExamDataError extends Error {
  override readonly name = 'InvalidExamDataError';
}
