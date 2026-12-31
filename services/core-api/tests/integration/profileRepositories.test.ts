import { randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import { ConsentRecord } from '../../src/modules/identity-profile/domain/ConsentRecord';
import { GetProfileUseCase } from '../../src/modules/identity-profile/application/GetProfileUseCase';
import { Email } from '../../src/modules/identity-profile/domain/Email';
import { FullName } from '../../src/modules/identity-profile/domain/FullName';
import { NationalId } from '../../src/modules/identity-profile/domain/NationalId';
import { PatientAccount } from '../../src/modules/identity-profile/domain/PatientAccount';
import { PostgresBodyMetricsRepository } from '../../src/modules/identity-profile/infrastructure/PostgresBodyMetricsRepository';
import { PostgresPatientRepository } from '../../src/modules/identity-profile/infrastructure/PostgresPatientRepository';
import { createPool } from '../../src/shared/database/pool';
import { getTestDatabaseUrl } from './testDatabase';

describe('Perfil con PostgreSQL', () => {
  let pool: Pool;
  let patients: PostgresPatientRepository;
  let bodyMetrics: PostgresBodyMetricsRepository;

  beforeAll(() => {
    pool = createPool(getTestDatabaseUrl());
    patients = new PostgresPatientRepository(pool);
    bodyMetrics = new PostgresBodyMetricsRepository(pool);
  });
  beforeEach(() => pool.query('TRUNCATE patients CASCADE'));
  afterAll(() => pool.end());

  async function addPatient(nationalId: string, email: string): Promise<PatientAccount> {
    const account = PatientAccount.register({
      id: randomUUID(),
      fullName: FullName.create('María Castro'),
      nationalId: NationalId.create(nationalId),
      email: Email.create(email),
      passwordHash: 'hash',
      consent: ConsentRecord.accept(true, new Date()),
    });
    await patients.add(account);
    return account;
  }
  const addMaria = () => addPatient('1724589103', 'maria@salud.ec');
  const addLuis = () => addPatient('0912345678', 'luis@salud.ec');

  const insertMetrics = (patientId: string, measuredOn: string, weightKg: number, fat = 27.4) =>
    pool.query(
      `INSERT INTO body_metrics
         (patient_id, measured_on, weight_kg, body_fat_pct, muscle_mass_pct, bmi)
       VALUES ($1, $2, $3, $4, 33.8, 26.8)`,
      [patientId, measuredOn, weightKg, fat]
    );

  it('devuelve números y la fecha exacta, con la diferencia de las dos últimas medidas', async () => {
    const maria = await addMaria();
    const luis = await addLuis();
    await insertMetrics(maria.id, '2026-11-14', 82.4);
    await insertMetrics(maria.id, '2026-09-01', 90);
    await insertMetrics(maria.id, '2026-10-14', 83.6);
    await insertMetrics(luis.id, '2026-12-01', 70);

    const getProfile = new GetProfileUseCase({ patients, bodyMetrics });
    expect((await getProfile.execute(maria.id)).metrics).toEqual({
      measuredAt: '2026-11-14',
      weightKg: 82.4,
      weightDeltaKg: -1.2,
      bodyFatPct: 27.4,
      muscleMassPct: 33.8,
      bmi: 26.8,
    });
    expect((await getProfile.execute(luis.id)).metrics).toMatchObject({ weightDeltaKg: 0 });
  });

  it('sin medidas devuelve una lista vacía', async () => {
    const maria = await addMaria();
    await expect(bodyMetrics.findRecent(maria.id, 2)).resolves.toEqual([]);
  });

  it('admite una sola medida por día y rechaza valores fuera de rango', async () => {
    const maria = await addMaria();
    await insertMetrics(maria.id, '2026-11-14', 82.4);
    await expect(insertMetrics(maria.id, '2026-11-14', 80)).rejects.toMatchObject({ code: '23505' });
    await expect(insertMetrics(maria.id, '2026-11-15', 0)).rejects.toMatchObject({ code: '23514' });
    await expect(insertMetrics(maria.id, '2026-11-15', 80, 70)).rejects.toMatchObject({ code: '23514' });
  });

  it('borra las medidas junto con el paciente', async () => {
    const maria = await addMaria();
    await insertMetrics(maria.id, '2026-11-14', 82.4);
    await pool.query('DELETE FROM patients');
    expect((await pool.query('SELECT 1 FROM body_metrics')).rowCount).toBe(0);
  });

  it('dos ediciones que parten de la misma lectura no se pisan ni tocan el plan', async () => {
    const original = await addMaria();
    // Mejora a Plus y cambio de contraseña mientras otra edición ya leyó la cuenta
    await pool.query(`UPDATE patients SET plan_tier = 'PLUS'`);
    await patients.update(original, original.changePasswordHash('hash-nuevo'));
    await patients.update(original, original.changeFullName(FullName.create('Ana Castro')));

    expect(await patients.findById(original.id)).toMatchObject({
      fullName: { value: 'Ana Castro' },
      email: { value: 'maria@salud.ec' },
      passwordHash: 'hash-nuevo',
      planTier: 'PLUS',
    });
  });

  it('solo modifica al paciente indicado', async () => {
    const maria = await addMaria();
    const luis = await addLuis();
    await patients.update(maria, maria.changeEmail(Email.create('ana@salud.ec')));
    await expect(patients.findById(luis.id)).resolves.toEqual(luis);
  });

  it('guarda el cambio de plan solo del paciente indicado, y editar el perfil no lo altera', async () => {
    const maria = await addMaria();
    const luis = await addLuis();
    const plus = maria.upgradeToPlus();
    await expect(patients.update(maria, plus)).resolves.toBe(true);
    await expect(patients.update(plus, plus.upgradeToPlus())).resolves.toBe(true);
    await patients.update(plus, plus.changeFullName(FullName.create('Ana Castro')));
    await expect(patients.findById(maria.id)).resolves.toMatchObject({
      fullName: { value: 'Ana Castro' },
      planTier: 'PLUS',
    });
    await expect(patients.findById(luis.id)).resolves.toEqual(luis);

    await patients.update(plus, plus.downgradeToFree());
    await expect(patients.findById(maria.id)).resolves.toMatchObject({ planTier: 'FREE' });
  });

  it('una mejora y una edición simultáneas conservan ambos cambios', async () => {
    const maria = await addMaria();
    await Promise.all([
      patients.update(maria, maria.changeFullName(FullName.create('Ana Castro'))),
      patients.update(maria, maria.upgradeToPlus()),
      patients.update(maria, maria.changeEmail(Email.create('ana@salud.ec'))),
      patients.update(maria, maria.upgradeToPlus()),
    ]);
    await expect(patients.findById(maria.id)).resolves.toMatchObject({
      fullName: { value: 'Ana Castro' },
      email: { value: 'ana@salud.ec' },
      planTier: 'PLUS',
    });
  });

  it('un correo ocupado da su propio error y no guarda nada', async () => {
    const maria = await addMaria();
    await addLuis();
    const updated = maria
      .changeFullName(FullName.create('Ana Castro'))
      .changeEmail(Email.create('luis@salud.ec'));
    await expect(patients.update(maria, updated)).rejects.toMatchObject({ code: 'EMAIL_NOT_AVAILABLE' });
    await expect(patients.findById(maria.id)).resolves.toEqual(maria);
  });

  it('si dos cuentas piden a la vez el mismo correo, solo una lo obtiene', async () => {
    const accounts = [await addMaria(), await addLuis()];
    const results = await Promise.allSettled(
      accounts.map((account) =>
        patients.update(account, account.changeEmail(Email.create('nuevo@salud.ec')))
      )
    );
    expect(results.map((result) => result.status).sort()).toEqual(['fulfilled', 'rejected']);
    const rejected = results.find((result) => result.status === 'rejected');
    expect(rejected?.reason).toMatchObject({ code: 'EMAIL_NOT_AVAILABLE' });
  });

  it('informa si la cuenta ya no existe', async () => {
    const maria = await addMaria();
    await pool.query('DELETE FROM patients');
    await expect(patients.findById(maria.id)).resolves.toBeUndefined();
    const updated = maria.changeFullName(FullName.create('Ana Castro'));
    await expect(patients.update(maria, updated)).resolves.toBe(false);
  });
});
