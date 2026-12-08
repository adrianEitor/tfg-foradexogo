// Probas de normalizar(). Execútanse con: npm test

import { describe, expect, it } from 'vitest';        // funcións para escribir probas
import { normalizar } from '@/analise/normalizar';    // función que se proba


// Cada caso: o texto de entrada, o que debe devolver e por que
const CASOS =
[
  {
    motivo: 'pasa a minúsculas',
    entrada: 'GIROS Gratis',
    esperado: 'giros gratis',
  },
  {
    motivo: 'quita as tiles',
    entrada: 'Depósito mínimo',
    esperado: 'deposito minimo',
  },
  {
    motivo: 'a ñ queda en n',
    entrada: 'España',
    esperado: 'espana',
  },
  {
    motivo: 'pasa as letras con estilo a letras normais',
    entrada: '𝐂𝐚𝐬𝐢𝐧𝐨 ｃａｓｉｎｏ',
    esperado: 'casino casino',
  },
  {
    motivo: 'o guión separa palabras',
    entrada: 'cash-out',
    esperado: 'cash out',
  },
  {
    motivo: 'o apóstrofo separa palabras',
    entrada: "Play'n GO",
    esperado: 'play n go',
  },
  {
    motivo: 'varios signos e espazos seguidos quedan nun só espazo',
    entrada: '¡Giros  -  gratis!',
    esperado: 'giros gratis',
  },
  {
    motivo: 'os saltos de liña e tabuladores tamén son espazos',
    entrada: 'apuestas\nen\tdirecto',
    esperado: 'apuestas en directo',
  },
  {
    motivo: 'non toca os números nin as palabras con números',
    entrada: 'bet365 1x2 cuota 1.85',
    esperado: 'bet365 1x2 cuota 1 85',
  },
  {
    motivo: 'un texto só con espazos queda baleiro',
    entrada: '   ',
    esperado: '',
  },
  {
    motivo: 'exemplo da cabeceira de normalizar.ts',
    entrada: '¡Consigue 50 GIROS-Gratis en Casino.es!',
    esperado: 'consigue 50 giros gratis en casino es',
  },
];


// Unha proba por caso: Vitest mostra o motivo con ✓ ou ✗
describe('normalizar', () =>
{
  for (const caso of CASOS)
  {
    it(caso.motivo, () =>
    {
      const resultado = normalizar(caso.entrada);

      expect(resultado).toBe(caso.esperado);
    });
  }
});
