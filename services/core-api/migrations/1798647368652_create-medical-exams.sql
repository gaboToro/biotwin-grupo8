-- Up Migration
-- El archivo original no se guarda; el estado clínico tampoco, porque se calcula al leer
CREATE TABLE medical_exams (
  id          uuid PRIMARY KEY,
  patient_id  uuid NOT NULL
              CONSTRAINT medical_exams_patient_id_fkey REFERENCES patients (id) ON DELETE CASCADE,
  file_name   text NOT NULL CHECK (char_length(file_name) BETWEEN 1 AND 255),
  file_type   text NOT NULL CHECK (file_type IN ('PDF', 'JPG', 'PNG')),
  uploaded_at timestamptz NOT NULL
);

CREATE INDEX medical_exams_patient_uploaded_idx ON medical_exams (patient_id, uploaded_at DESC);

CREATE TABLE biomarker_readings (
  exam_id   uuid NOT NULL REFERENCES medical_exams (id) ON DELETE CASCADE,
  code      text NOT NULL
            CHECK (code IN ('GLUCOSE', 'HBA1C', 'TRIGLYCERIDES', 'CREATININE', 'BP')),
  unit      text NOT NULL,
  value     numeric,
  systolic  smallint,
  diastolic smallint,
  PRIMARY KEY (exam_id, code),
  CHECK (
    (code = 'BP' AND value IS NULL AND systolic IS NOT NULL AND diastolic IS NOT NULL
      AND diastolic > 0 AND systolic > diastolic)
    OR
    (code <> 'BP' AND value IS NOT NULL AND value > 0
      AND systolic IS NULL AND diastolic IS NULL)
  )
);

-- Down Migration
DROP TABLE biomarker_readings;
DROP TABLE medical_exams;
