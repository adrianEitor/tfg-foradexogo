// Probas das señais da URL. Execútanse con: npm test

import { describe, expect, it } from 'vitest';     // funcións para escribir probas
import {                                           // funcións que se proban
  palabrasNoDominio,
  eDominioEspello,
  parametrosDeAfiliado,
} from '@/analise/url';


// Listas pequenas para as probas: así non dependen dos ficheiros .txt
const PALABRAS = ['casino', 'bet', 'poker', 'bingo'];
const PARAMETROS = ['btag', 'stag', 'aff clickid'];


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
    motivo: 'a terminación non conta',
    dominio: 'peliculas.bingo',
    esperado: [],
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


// 3. Parámetros de afiliado
const CASOS_PARAMETROS =
[
  {
    motivo: 'atopa o parámetro entre outros',
    busca: '?stag=123&lang=es',
    esperado: ['stag'],
  },
  {
    motivo: 'compara os nomes normalizados',
    busca: '?aff_clickId=abc',
    esperado: ['aff clickid'],
  },
  {
    motivo: 'non importan as maiúsculas',
    busca: '?BTAG=1',
    esperado: ['btag'],
  },
  {
    motivo: 'un parámetro normal non conta',
    busca: '?q=noticias',
    esperado: [],
  },
  {
    motivo: 'unha URL sen parámetros non ten ningún',
    busca: '',
    esperado: [],
  },
];

describe('parametrosDeAfiliado', () =>
{
  for (const caso of CASOS_PARAMETROS)
  {
    it(caso.motivo, () =>
    {
      const resultado = parametrosDeAfiliado(caso.busca, PARAMETROS);

      expect(resultado).toEqual(caso.esperado);
    });
  }
});
