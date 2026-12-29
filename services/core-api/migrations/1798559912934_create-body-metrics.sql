-- Up Migration
-- Los rangos coinciden con los del Value Object BodyMetrics
CREATE TABLE body_metrics (
  patient_id      uuid NOT NULL REFERENCES patients (id) ON DELETE CASCADE,
  measured_on     date NOT NULL,
  weight_kg       numeric(4,1) NOT NULL CHECK (weight_kg > 0 AND weight_kg <= 500),
  body_fat_pct    numeric(4,1) NOT NULL CHECK (body_fat_pct BETWEEN 0 AND 100),
  muscle_mass_pct numeric(4,1) NOT NULL CHECK (muscle_mass_pct BETWEEN 0 AND 100),
  bmi             numeric(4,1) NOT NULL CHECK (bmi > 0 AND bmi <= 150),
  PRIMARY KEY (patient_id, measured_on),
  CHECK (body_fat_pct + muscle_mass_pct <= 100)
);

-- Down Migration
DROP TABLE body_metrics;
