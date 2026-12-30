import { detectFileType } from '../../src/modules/exams/application/detectFileType';
import { sanitizeFileName } from '../../src/modules/exams/application/sanitizeFileName';
import { JPG, PDF, PNG } from './fakes';

describe('detectFileType', () => {
  it.each([
    ['PDF', PDF],
    ['JPG', JPG],
    ['PNG', PNG],
  ])('reconoce %s por sus primeros bytes', (expected, content) => {
    expect(detectFileType(content)).toBe(expected);
  });

  it.each([
    ['ejecutable', Buffer.from('MZ\x90\x00')],
    ['HTML', Buffer.from('<html>%PDF-')],
    ['PDF que no empieza por su firma', Buffer.from(' %PDF-1.4')],
    ['firma incompleta', Buffer.from('%PDF')],
    ['vacío', Buffer.alloc(0)],
  ])('no reconoce %s', (_name, content) => {
    expect(detectFileType(content)).toBeUndefined();
  });
});

describe('sanitizeFileName', () => {
  it.each([
    ['Exámen_Ñandú 14 nov.pdf', 'Exámen_Ñandú 14 nov.pdf'],
    ['../../etc/examen.pdf', 'examen.pdf'],
    ['C:\\Users\\ana\\examen.pdf', 'examen.pdf'],
    ['exa\u0000men\n.pdf', 'examen.pdf'],
    ['examen\u202Efdp.exe', 'examenfdp.exe'],
    ['Exa\u0301men.pdf', 'Exámen.pdf'],
    ['  examen.pdf  ', 'examen.pdf'],
    ['', 'examen.pdf'],
    ['carpeta/', 'examen.pdf'],
    ['\u0000', 'examen.pdf'],
  ])('convierte %j en %j', (input, expected) => {
    expect(sanitizeFileName(input, 'PDF')).toBe(expected);
  });

  it('recorta a 255 caracteres conservando la extensión', () => {
    const result = sanitizeFileName(`${'ñ'.repeat(300)}.pdf`, 'PDF');
    expect(result).toBe(`${'ñ'.repeat(251)}.pdf`);
  });

  it('no parte un emoji al recortar', () => {
    const result = sanitizeFileName(`${'a'.repeat(250)}😀${'b'.repeat(20)}.pdf`, 'PDF');
    expect(result).toBe(`${'a'.repeat(250)}.pdf`);
  });
});
