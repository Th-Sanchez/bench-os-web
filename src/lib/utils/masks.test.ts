import { describe, expect, it } from 'vitest';
import {
  isValidBrazilianPhone,
  isValidCnpj,
  isValidCpf,
  isValidCpfOrCnpj,
  maskCpfCnpj,
} from './masks';

describe('Brazilian identifier validators', () => {
  it('validates CPF check digits and rejects repeated sequences', () => {
    expect(isValidCpf('529.982.247-25')).toBe(true);
    expect(isValidCpf('11144477735')).toBe(true);
    expect(isValidCpf('111.111.111-11')).toBe(false);
    expect(isValidCpf('529.982.247-26')).toBe(false);
    expect(isValidCpf('12345')).toBe(false);
  });

  it('validates numeric and RFB 2026 alphanumeric CNPJ check digits', () => {
    expect(isValidCnpj('11.222.333/0001-81')).toBe(true);
    expect(isValidCnpj('11444777000161')).toBe(true);
    expect(isValidCnpj('12.ABC.345/01DE-35')).toBe(true);
    expect(isValidCnpj('12abc34501de35')).toBe(true);
    expect(maskCpfCnpj('12abc34501de35')).toBe('12.ABC.345/01DE-35');
    expect(isValidCnpj('12.ABC.345/01DE-36')).toBe(false);
    expect(isValidCnpj('12.ABC.345/01DE-3A')).toBe(false);
    expect(isValidCnpj('00.000.000/0000-00')).toBe(false);
    expect(isValidCnpj('12.345.678/0001-99')).toBe(false);
    expect(isValidCpfOrCnpj('11.222.333/0001-81')).toBe(true);
    expect(isValidCpfOrCnpj('12.ABC.345/01DE-35')).toBe(true);
    expect(isValidCpfOrCnpj('529.982.247-25')).toBe(true);
    expect(isValidCpfOrCnpj('123456789012')).toBe(false);
  });

  it('validates Brazilian landline and mobile phone numbers with ANATEL DDDs', () => {
    expect(isValidBrazilianPhone('(11) 98765-4321')).toBe(true);
    expect(isValidBrazilianPhone('2133334444')).toBe(true);
    expect(isValidBrazilianPhone('+55 (41) 99876-5432')).toBe(true);

    expect(isValidBrazilianPhone('(00) 98765-4321')).toBe(false);
    expect(isValidBrazilianPhone('(11) 88765-4321')).toBe(false);
    expect(isValidBrazilianPhone('(11) 90765-4321')).toBe(false);
    expect(isValidBrazilianPhone('(11) 99999-9999')).toBe(false);
    expect(isValidBrazilianPhone('(11) 1234-5678')).toBe(false);
  });
});
