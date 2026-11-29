// Probas de partirNome(). Execútanse con: npm test

import { describe, expect, it } from 'vitest';     // funcións para escribir probas
import { partirNome } from '@/analise/nomes';      // función que se proba


// Cada caso: o nome de entrada, o que debe devolver e por que
const CASOS =
[
  {
    motivo: 'os guións e guións baixos separan palabras',
    entrada: 'bet-slip__item',
    esperado: 'bet slip item',
  },
  {
    motivo: 'separa as palabras unidas cunha maiúscula',
    entrada: 'boostedOdds',
    esperado: 'boosted odds',
  },
  {
    motivo: 'separa unha sigla en maiúsculas da palabra seguinte',
    entrada: 'VIPBonus',
    esperado: 'vip bonus',
  },
  {
    motivo: 'separa a sigla aínda que a palabra seguinte empece igual',
    entrada: 'BETSlip',
    esperado: 'bet slip',
  },
  {
    motivo: 'unha palabra toda en maiúsculas queda enteira',
    entrada: 'BETS',
    esperado: 'bets',
  },
  {
    motivo: 'separa as letras dos números nos dous sentidos',
    entrada: 'slots2 2col',
    esperado: 'slots 2 2 col',
  },
  {
    motivo: 'unha palabra que contén outra queda enteira',
    entrada: 'alphabet',
    esperado: 'alphabet',
  },
  {
    motivo: 'varias clases nun só atributo',
    entrada: 'card  is-active',
    esperado: 'card is active',
  },
  {
    motivo: 'un nome baleiro queda baleiro',
    entrada: '',
    esperado: '',
  },
];


// Unha proba por caso: Vitest mostra o motivo con ✓ ou ✗
describe('partirNome', () =>
{
  for (const caso of CASOS)
  {
    it(caso.motivo, () =>
    {
      const resultado = partirNome(caso.entrada);

      expect(resultado).toBe(caso.esperado);
    });
  }
});
