import { activityService, authService, examsService } from '../api/biotwinApi';
import { sizes } from '../../theme';

// Pruebas de reglas críticas de seguridad y lógica (modo mock activo por defecto)
describe('examsService.uploadExam (ADR-08)', () => {
  const baseAsset = {
    uri: 'file:///exam.pdf',
    name: 'exam.pdf',
    mimeType: 'application/pdf' as const,
    sizeBytes: 1024,
  };

  it('rechaza archivos mayores a 5 MB', async () => {
    await expect(
      examsService.uploadExam({ ...baseAsset, sizeBytes: sizes.maxUploadBytes + 1 })
    ).rejects.toThrow('5 MB');
  });

  it('rechaza formatos no permitidos', async () => {
    await expect(
      examsService.uploadExam({ ...baseAsset, mimeType: 'text/plain' as never })
    ).rejects.toThrow('Formato no permitido');
  });

  it('acepta un PDF válido y lo agrega a la lista', async () => {
    const res = await examsService.uploadExam(baseAsset);
    expect(res.fileType).toBe('PDF');
    const list = await examsService.listExams();
    expect(list[0].fileName).toBe('exam.pdf');
  });

  it('elimina un examen existente del historial', async () => {
    const created = await examsService.uploadExam({ ...baseAsset, name: 'borrar.pdf' });
    const result = await examsService.deleteExam(created.id);
    expect(result.deleted).toBe(true);
    const list = await examsService.listExams();
    expect(list.some((e) => e.id === created.id)).toBe(false);
  });
});

describe('authService.register', () => {
  it('exige aceptar el consentimiento LOPDP', async () => {
    await expect(
      authService.register({
        fullName: 'Ana',
        nationalId: '1700000000',
        email: 'ana@test.ec',
        password: 'Clave1234',
        lopdpAccepted: false,
      })
    ).rejects.toThrow('LOPDP');
  });
});

describe('activityService.syncSteps', () => {
  it('desbloquea recompensas al llegar a la meta del quinto día', async () => {
    const plan = await activityService.syncSteps({ date: '2026-11-14', steps: 8000, sleepHours: null });
    expect(plan.remainingSteps).toBe(0);
    expect(plan.rewardsUnlocked).toBe(true);
  });

  it('mantiene recompensas bloqueadas si no llega a la meta', async () => {
    const plan = await activityService.syncSteps({ date: '2026-11-14', steps: 3000, sleepHours: null });
    expect(plan.rewardsUnlocked).toBe(false);
    expect(plan.remainingSteps).toBe(5000);
  });
});
