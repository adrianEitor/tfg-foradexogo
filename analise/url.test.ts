// Probas das señais da URL. Execútanse con: npm test

import { describe, expect, it } from 'vitest';     // funcións para escribir probas
import {                                           // funcións que se proban
  palabrasNoDominio,
  eDominioEspello,
} from '@/analise/url';


// Lista pequena para as probas: así non dependen do ficheiro .txt
const PALABRAS = ['casino', 'bet', 'poker', 'bingo'];


// 1. Palabras no dominio
const CASOS_PALABRAS =
[
  {
    motivo: 'atopa a palabra pegada a outra',
    dominio: 'exemplocasino1.com',
    esperado: ['casino'],
  },
  {
    motivo: 'atopa palabras en varias partes do dominio',
    dominio: 'casino.exemplopoker1.com',
    esperado: ['casino', 'poker'],
  },
  {
    motivo: 'tamén conta a terminación (só suma tema débil)',
    dominio: 'peliculas.bingo',
    esperado: ['bingo'],
  },
  {
    motivo: 'unha web normal non ten ningunha',
    dominio: 'www.noticias.es',
    esperado: [],
  },
  {
    motivo: 'falso aceptado: «bet» dentro de «alphabet» (só suma tema)',
    dominio: 'alphabet.com',
    esperado: ['bet'],
  },
];

describe('palabrasNoDominio', () =>
{
  for (const caso of CASOS_PALABRAS)
  {
    it(caso.motivo, () =>
    {
      const resultado = palabrasNoDominio(caso.dominio, PALABRAS);

      expect(resultado).toEqual(caso.esperado);
    });
  }
});


// 2. Dominios espello
const CASOS_ESPELLO =
[
  {
    motivo: 'palabra e cifras ao final',
    dominio: 'exemplocasino1.com',
    esperado: true,
  },
  {
    motivo: 'tamén cun guión no medio',
    dominio: 'exemplo-bet2.com',
    esperado: true,
  },
  {
    motivo: 'tamén nun subdominio',
    dominio: 'casino.exemplopoker1.com',
    esperado: true,
  },
  {
    motivo: 'sen cifras non é un espello',
    dominio: 'exemplocasino.com',
    esperado: false,
  },
  {
    motivo: 'cifras sen palabra do sector non é un espello',
    dominio: 'exemplo13.com',
    esperado: false,
  },
];

describe('eDominioEspello', () =>
{
  for (const caso of CASOS_ESPELLO)
  {
    it(caso.motivo, () =>
    {
      const resultado = eDominioEspello(caso.dominio, PALABRAS);

      expect(resultado).toBe(caso.esperado);
    });
  }
});
