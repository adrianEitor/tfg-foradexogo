// Probas de eCota(). Execútanse con: npm test

import { describe, expect, it } from 'vitest';     // funcións para escribir probas
import { eCota } from '@/analise/cotas';           // función que se proba


// Cada caso: o texto, se debe recoñecerse como cota e por que
const CASOS =
[
  {
    motivo: 'cota con punto decimal',
    texto: '5.90',
    esperado: true,
  },
  {
    motivo: 'cota con coma decimal',
    texto: '1,85',
    esperado: true,
  },
  {
    motivo: 'os espazos dos extremos non importan',
    texto: ' 14.00 ',
    esperado: true,
  },
  {
    motivo: 'o máximo, 1000, aínda conta',
    texto: '1000.00',
    esperado: true,
  },
  {
    motivo: 'por debaixo de 1,01 non é unha cota',
    texto: '1.00',
    esperado: false,
  },
  {
    motivo: 'un número menor ca 1 non é unha cota',
    texto: '0.75',
    esperado: false,
  },
  {
    motivo: 'por riba de 1000 non conta',
    texto: '1000.01',
    esperado: false,
  },
  {
    motivo: 'cun só decimal non conta',
    texto: '1.5',
    esperado: false,
  },
  {
    motivo: 'con tres decimais non conta',
    texto: '1.850',
    esperado: false,
  },
  {
    motivo: 'unha porcentaxe non é unha cota',
    texto: '1.85%',
    esperado: false,
  },
  {
    motivo: 'un prezo co símbolo do euro non é unha cota',
    texto: '14,99 €',
    esperado: false,
  },
  {
    motivo: 'o número ten que ir só',
    texto: 'Cuota 1.85',
    esperado: false,
  },
  {
    motivo: 'un resultado non é unha cota',
    texto: '2-1',
    esperado: false,
  },
  {
    motivo: 'un número sen decimais non é unha cota',
    texto: '2026',
    esperado: false,
  },
  {
    motivo: 'un número con separador de miles non é unha cota',
    texto: '1.000,00',
    esperado: false,
  },
  {
    motivo: 'un texto baleiro non é unha cota',
    texto: '',
    esperado: false,
  },
];


// Unha proba por caso: Vitest mostra o motivo con ✓ ou ✗
describe('eCota', () =>
{
  for (const caso of CASOS)
  {
    it(caso.motivo, () =>
    {
      const resultado = eCota(caso.texto);

      expect(resultado).toBe(caso.esperado);
    });
  }
});
