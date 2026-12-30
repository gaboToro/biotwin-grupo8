// Se publica cuando el examen ya está guardado
export interface ExamUploadedAndParsedEvent {
  type: 'ExamUploadedAndParsed';
  patientId: string;
  examId: string;
  occurredAt: Date;
}
