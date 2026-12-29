import jwt, { type SignOptions } from 'jsonwebtoken';

const ALGORITHM = 'HS256';

export class JwtService {
  constructor(private readonly options: { secret: string; expiresIn: string }) {}

  // El token solo identifica al paciente: sin nombre, correo, cédula ni plan
  issue(userId: string): string {
    return jwt.sign({}, this.options.secret, {
      algorithm: ALGORITHM,
      subject: userId,
      // El formato ya se validó en la configuración
      expiresIn: this.options.expiresIn as SignOptions['expiresIn'],
    });
  }

  // Devuelve el id del paciente o lanza un error si el token no es válido
  verify(token: string): string {
    const payload = jwt.verify(token, this.options.secret, { algorithms: [ALGORITHM] });
    if (typeof payload === 'string' || !payload.sub || payload.exp === undefined) {
      throw new jwt.JsonWebTokenError('Token incompleto');
    }
    return payload.sub;
  }
}
