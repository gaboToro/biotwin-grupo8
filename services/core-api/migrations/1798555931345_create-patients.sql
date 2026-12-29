-- Up Migration
CREATE TABLE patients (
  id            uuid PRIMARY KEY,
  full_name     text NOT NULL,
  national_id   text NOT NULL
                CONSTRAINT patients_national_id_key UNIQUE
                CHECK (national_id ~ '^[0-9]{10}$'),
  email         text NOT NULL CONSTRAINT patients_email_key UNIQUE,
  password_hash text NOT NULL,
  plan_tier     text NOT NULL DEFAULT 'FREE' CHECK (plan_tier IN ('FREE', 'PLUS')),
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE patient_consents (
  patient_id     uuid NOT NULL REFERENCES patients (id) ON DELETE CASCADE,
  policy_version text NOT NULL,
  accepted_at    timestamptz NOT NULL,
  PRIMARY KEY (patient_id, policy_version)
);

-- Down Migration
DROP TABLE patient_consents;
DROP TABLE patients;
