// Validaciones puras de formularios de acceso (01A Login y 01B Registro)

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CEDULA_REGEX = /^\d{10}$/;

export interface LoginErrors {
  identifier?: string;
  password?: string;
}

export interface RegisterErrors {
  fullName?: string;
  nationalId?: string;
  email?: string;
  password?: string;
  lopdpAccepted?: string;
}

export function validateLoginForm(identifier: string, password: string): LoginErrors {
  const errors: LoginErrors = {};
  const cleanId = identifier.trim();

  if (!cleanId) {
    errors.identifier = 'Ingresa tu correo o número de cédula.';
  } else if (!EMAIL_REGEX.test(cleanId) && !CEDULA_REGEX.test(cleanId)) {
    errors.identifier = 'Ingresa un correo válido o una cédula de 10 dígitos.';
  }

  if (!password) {
    errors.password = 'Ingresa tu contraseña.';
  } else if (password.length < 6) {
    errors.password = 'La contraseña debe tener al menos 6 caracteres.';
  }

  return errors;
}

export function validateRegisterForm(input: {
  fullName: string;
  nationalId: string;
  email: string;
  password: string;
  lopdpAccepted: boolean;
}): RegisterErrors {
  const errors: RegisterErrors = {};

  if (input.fullName.trim().length < 3) {
    errors.fullName = 'Ingresa tu nombre y apellido.';
  }

  if (!CEDULA_REGEX.test(input.nationalId.trim())) {
    errors.nationalId = 'La cédula debe tener exactamente 10 dígitos.';
  }

  if (!EMAIL_REGEX.test(input.email.trim())) {
    errors.email = 'Ingresa un correo electrónico válido.';
  }

  if (input.password.length < 8) {
    errors.password = 'La contraseña debe tener al menos 8 caracteres.';
  }

  if (!input.lopdpAccepted) {
    errors.lopdpAccepted = 'Debes aceptar el consentimiento LOPDP para continuar.';
  }

  return errors;
}
