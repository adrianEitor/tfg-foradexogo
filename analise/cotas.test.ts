// Probas de eCota() e contaComoCota(). Execútanse con: npm test

import { describe, expect, it } from 'vitest';               // funcións para escribir probas
import { eCota, contaComoCota } from '@/analise/cotas';      // funcións que se proban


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
    motivo: 'cun só decimal non conta (valoracións)',
    texto: '1.5',
    esperado: false,
  },
  {
    motivo: 'con tres decimais conta',
    texto: '1.715',
    esperado: true,
  },
  {
    motivo: 'con catro decimais non conta',
    texto: '1.7155',
    esperado: false,
  },
  {
    motivo: 'limitación aceptada: un número con punto de miles pasa por cota (2,5)',
    texto: '2.500',
    esperado: true,
  },
  {
    motivo: 'mil con punto de miles queda por debaixo de 1,01',
    texto: '1.000',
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


// Cada caso: o fragmento de texto, o texto enteiro do seu elemento, se debe
// contar como cota e por que
const CASOS_ELEMENTO =
[
  {
    motivo: 'a cota soa no seu elemento conta',
    texto: '1.85',
    elemento: '1.85',
    esperado: true,
  },
  {
    motivo: 'a cota coa etiqueta 1 nun recadro conta',
    texto: '2.85',
    elemento: '12.85',
    esperado: true,
  },
  {
    motivo: 'a etiqueta X conta en maiúscula',
    texto: '3.40',
    elemento: 'X3.40',
    esperado: true,
  },
  {
    motivo: 'a cota co nome do resultado (Draw) conta',
    texto: '3.92',
    elemento: 'Draw3.92',
    esperado: true,
  },
  {
    motivo: '«over» non serve de etiqueta: o número é a liña de goles',
    texto: '2.5',
    elemento: 'Over2.5',
    esperado: false,
  },
  {
    motivo: 'unha porcentaxe co símbolo noutro fragmento non conta',
    texto: '106.27',
    elemento: '106.27%',
    esperado: false,
  },
  {
    motivo: 'un importe co símbolo do euro noutro fragmento non conta',
    texto: '8.45',
    elemento: '€ 8.45',
    esperado: false,
  },
  {
    motivo: 'a palabra «cuota» non serve de etiqueta: tamén é o prezo dun ximnasio ou dun carné de socio',
    texto: '5.90',
    elemento: 'Cuota: 5.90',
    esperado: false,
  },
];


// Unha proba por caso, coma nas anteriores
describe('contaComoCota', () =>
{
  for (const caso of CASOS_ELEMENTO)
  {
    it(caso.motivo, () =>
    {
      const resultado = contaComoCota(caso.texto, caso.elemento);

      expect(resultado).toBe(caso.esperado);
    });
  }
});
