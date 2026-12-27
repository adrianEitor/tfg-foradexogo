// Probas da recarga das pestanas. Execútanse con: npm test

import { describe, expect, it } from 'vitest';          // funcións para escribir probas
import
{
  idsParaRecargar,
  seActivaAlgunGrupo,
  protexenMaisSenContarListas,
} from '@/control_acceso/recarga';                      // funcións que se proban
import { axustesPorDefecto } from '@/control_acceso/axustes';  // axustes sen cambiar nada
import type { Axustes } from '@/control_acceso/axustes';


// Os tres grupos de regras do manifesto
const TODOS = ['dgoj', 'hagezi', 'marcas'];

// Cada caso: unha pestana, os ids que se esperan e por que
const CASOS_PESTANA =
[
  {
    motivo: 'unha web https recárgase',
    pestana: { id: 7, discarded: false, url: 'https://exemplo.com/' },
    esperado: [7],
  },
  {
    motivo: 'unha web http recárgase',
    pestana: { id: 7, discarded: false, url: 'http://exemplo.com/' },
    esperado: [7],
  },
  {
    motivo: 'cargando a primeira páxina, vale o enderezo que está cargando',
    pestana: { id: 7, discarded: false, url: '', pendingUrl: 'https://exemplo.com/' },
    esperado: [7],
  },
  {
    motivo: 'unha pestana durmida non se recarga',
    pestana: { id: 7, discarded: true, url: 'https://exemplo.com/' },
    esperado: [],
  },
  {
    motivo: 'unha páxina do navegador non se recarga',
    pestana: { id: 7, discarded: false, url: 'chrome://extensions/' },
    esperado: [],
  },
  {
    motivo: 'a páxina de bloqueo da extensión non se recarga',
    pestana: { id: 7, discarded: false, url: 'chrome-extension://abcdefghijklmnop/bloqueo.html?fonte=dgoj' },
    esperado: [],
  },
  {
    motivo: 'sen enderezo non se recarga',
    pestana: { id: 7, discarded: false },
    esperado: [],
  },
  {
    motivo: 'sen id non se pode recargar',
    pestana: { discarded: false, url: 'https://exemplo.com/' },
    esperado: [],
  },
];

// Cada caso: grupos activos antes e despois, o esperado e por que
const CASOS_GRUPOS =
[
  {
    motivo: 'ao rematar a pausa actívanse todos',
    antes: [],
    despois: TODOS,
    esperado: true,
  },
  {
    motivo: 'se faltaba un só grupo, tamén',
    antes: ['dgoj', 'marcas'],
    despois: TODOS,
    esperado: true,
  },
  {
    motivo: 'coa protección xa activa non se activa nada',
    antes: TODOS,
    despois: TODOS,
    esperado: false,
  },
  {
    motivo: 'ao empezar a pausa non se activa nada',
    antes: TODOS,
    despois: [],
    esperado: false,
  },
  {
    motivo: 'en pausa sen cambios non se activa nada',
    antes: [],
    despois: [],
    esperado: false,
  },
];


// Axustes de exemplo: os que hai ao instalar, cunha web permitida, coas
// listas desactivadas, coa análise do contido desactivada e co nivel de
// detección alto
const NORMAIS: Axustes = axustesPorDefecto();
const CON_WEB: Axustes = { ...NORMAIS, permitidas: ['exemplo.com'] };
const SEN_LISTAS: Axustes = { ...NORMAIS, hagezi: false, marcas: false };
const SEN_ANALISE: Axustes = { ...NORMAIS, contido: false };
const NIVEL_ALTO: Axustes = { ...NORMAIS, nivelDeteccion: 'alto' };

// Cada caso: os axustes antes e despois, se protexen máis e por que
const CASOS_AXUSTES =
[
  {
    motivo: 'quitar unha web permitida, si',
    antes: CON_WEB,
    despois: NORMAIS,
    esperado: true,
  },
  {
    motivo: 'permitir unha web, non',
    antes: NORMAIS,
    despois: CON_WEB,
    esperado: false,
  },
  {
    motivo: 'activar as listas, non: detéctao seActivaAlgunGrupo',
    antes: SEN_LISTAS,
    despois: NORMAIS,
    esperado: false,
  },
  {
    motivo: 'desactivar as listas, non',
    antes: NORMAIS,
    despois: SEN_LISTAS,
    esperado: false,
  },
  {
    motivo: 'quitar unha web permitida coas listas desactivadas, si',
    antes: { ...SEN_LISTAS, permitidas: ['exemplo.com'] },
    despois: SEN_LISTAS,
    esperado: true,
  },
  {
    motivo: 'activar a análise do contido, si',
    antes: SEN_ANALISE,
    despois: NORMAIS,
    esperado: true,
  },
  {
    motivo: 'desactivar a análise do contido, non',
    antes: NORMAIS,
    despois: SEN_ANALISE,
    esperado: false,
  },
  {
    motivo: 'aumentar o nivel de detección, si',
    antes: NORMAIS,
    despois: NIVEL_ALTO,
    esperado: true,
  },
  {
    motivo: 'reducir o nivel de detección, non',
    antes: NIVEL_ALTO,
    despois: NORMAIS,
    esperado: false,
  },
  {
    motivo: 'activar as listas coa análise desactivada, non: detéctao seActivaAlgunGrupo',
    antes: { ...SEN_LISTAS, contido: false },
    despois: SEN_ANALISE,
    esperado: false,
  },
];


describe('idsParaRecargar', () =>
{
  for (const caso of CASOS_PESTANA)
  {
    it(caso.motivo, () =>
    {
      const resultado = idsParaRecargar([caso.pestana]);

      expect(resultado).toEqual(caso.esperado);
    });
  }

  it('entre varias pestanas, devolve só as que hai que recargar e na mesma orde', () =>
  {
    const pestanas =
    [
      { id: 1, discarded: false, url: 'https://exemplo.com/' },
      { id: 2, discarded: false, url: 'chrome://extensions/' },
      { id: 3, discarded: true, url: 'https://exemplo.com/' },
      { id: 4, discarded: false, url: 'http://exemplo.org/' },
    ];

    const resultado = idsParaRecargar(pestanas);

    expect(resultado).toEqual([1, 4]);
  });
});


describe('seActivaAlgunGrupo', () =>
{
  for (const caso of CASOS_GRUPOS)
  {
    it(caso.motivo, () =>
    {
      const resultado = seActivaAlgunGrupo(caso.antes, caso.despois);

      expect(resultado).toBe(caso.esperado);
    });
  }
});


describe('protexenMaisSenContarListas', () =>
{
  for (const caso of CASOS_AXUSTES)
  {
    it(caso.motivo, () =>
    {
      const resultado = protexenMaisSenContarListas(caso.antes, caso.despois);

      expect(resultado).toBe(caso.esperado);
    });
  }
});
