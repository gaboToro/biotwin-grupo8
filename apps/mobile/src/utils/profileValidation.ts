// Validaciones puras para edición de perfil y cambio de contraseña (06B)

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface ProfileFormErrors {
  fullName?: string;
  email?: string;
  currentPassword?: string;
  newPassword?: string;
}

export function validateProfileUpdate(input: {
  fullName: string;
  email: string;
  currentPassword?: string;
  newPassword?: string;
}): ProfileFormErrors {
  const errors: ProfileFormErrors = {};

  if (input.fullName.trim().length < 3) {
    errors.fullName = 'Ingresa tu nombre completo.';
  }

  if (!EMAIL_REGEX.test(input.email.trim())) {
    errors.email = 'Ingresa un correo electrónico válido.';
  }

  const nextPwd = input.newPassword ?? '';
  const currentPwd = input.currentPassword ?? '';

  if (nextPwd.length > 0 || currentPwd.length > 0) {
    if (!currentPwd) {
      errors.currentPassword = 'Ingresa tu contraseña actual.';
    }
    if (nextPwd.length < 8) {
      errors.newPassword = 'La nueva contraseña debe tener al menos 8 caracteres.';
    }
  }

  return errors;
}
