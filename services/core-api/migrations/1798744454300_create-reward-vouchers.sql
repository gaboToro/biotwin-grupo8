-- Up Migration
-- PENDING: reservado mientras se envía el correo. SENT: el paciente ya tiene su código
CREATE TABLE reward_vouchers (
  id         uuid PRIMARY KEY,
  patient_id uuid NOT NULL
             CONSTRAINT reward_vouchers_patient_id_fkey
             REFERENCES patients (id) ON DELETE CASCADE,
  reward_id  text NOT NULL,
  code       text NOT NULL UNIQUE,
  week_start date NOT NULL,
  status     text NOT NULL CHECK (status IN ('PENDING', 'SENT')),
  created_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL CHECK (expires_at > created_at),
  -- También sirve de índice por paciente y semana
  UNIQUE (patient_id, week_start, reward_id)
);

-- Down Migration
DROP TABLE reward_vouchers;
