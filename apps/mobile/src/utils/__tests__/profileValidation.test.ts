import { profileService } from '../../services';
import { validateProfileUpdate } from '../profileValidation';

// Pruebas unitarias puras de 06A Perfil y 06B Información personal
describe('validateProfileUpdate', () => {
  it('permite actualizar nombre y correo sin cambiar contraseña', () => {
    const errors = validateProfileUpdate({
      fullName: 'María Castro',
      email: 'maria.castro@salud.ec',
    });
    expect(errors).toEqual({});
  });

  it('rechaza correo inválido y nombre muy corto', () => {
    const errors = validateProfileUpdate({
      fullName: 'Ma',
      email: 'correo-invalido',
    });
    expect(errors.fullName).toBeDefined();
    expect(errors.email).toBeDefined();
  });

  it('exige contraseña actual y mínimo 8 caracteres al cambiar clave', () => {
    const errors = validateProfileUpdate({
      fullName: 'María Castro',
      email: 'maria.castro@salud.ec',
      currentPassword: '',
      newPassword: '123',
    });
    expect(errors.currentPassword).toBeDefined();
    expect(errors.newPassword).toBeDefined();
  });
});

describe('profileService', () => {
  it('actualiza nombre y correo del paciente en el perfil', async () => {
    const res = await profileService.updateMe({
      fullName: 'María Gómez',
      email: 'maria.gomez@salud.ec',
    });
    expect(res.updated).toBe(true);
    expect(res.user.fullName).toBe('María Gómez');
    expect(res.user.email).toBe('maria.gomez@salud.ec');
  });
});
