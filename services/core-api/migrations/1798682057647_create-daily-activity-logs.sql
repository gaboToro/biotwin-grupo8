-- Up Migration
-- El cumplimiento de la meta no se guarda: se calcula a partir de los pasos
CREATE TABLE daily_activity_logs (
  patient_id  uuid NOT NULL
              CONSTRAINT daily_activity_logs_patient_id_fkey
              REFERENCES patients (id) ON DELETE CASCADE,
  log_date    date NOT NULL,
  steps       integer NOT NULL CHECK (steps BETWEEN 0 AND 100000),
  sleep_hours numeric(4,2) CHECK (sleep_hours BETWEEN 0 AND 24),
  PRIMARY KEY (patient_id, log_date)
);

-- Down Migration
DROP TABLE daily_activity_logs;
