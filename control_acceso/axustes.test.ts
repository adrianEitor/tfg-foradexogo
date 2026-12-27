// Probas dos axustes do que se bloquea. Execútanse con: npm test

import { describe, expect, it } from 'vitest';       // funcións para escribir probas
import
{
  axustesPorDefecto,
  comprobarAxustes,
  protexeMenos,
  podeCambiarAxustes,
} from '@/control_acceso/axustes';                   // funcións que se proban
import type { Estado } from '@/control_acceso/estado';


// Cada caso: o que hai gardado, as webs permitidas que se esperan e por que
const CASOS_COMPROBAR =
[
  {
    motivo: 'nunca se gardou: ningunha web permitida',
    gardado: undefined,
    esperado: [],
  },
  {
    motivo: 'webs ben gardadas: valen tal cal',
    gardado: { permitidas: ['exemplo.com', 'xogos.outra.com'] },
    esperado: ['exemplo.com', 'xogos.outra.com'],
  },
  {
    motivo: 'un texto no canto dos axustes: por defecto',
    gardado: 'hola',
    esperado: [],
  },
  {
    motivo: 'null no canto dos axustes: por defecto',
    gardado: null,
    esperado: [],
  },
  {
    motivo: 'axustes sen a lista: por defecto',
    gardado: {},
    esperado: [],
  },
  {
    motivo: 'un texto no canto da lista: por defecto',
    gardado: { permitidas: 'exemplo.com' },
    esperado: [],
  },
  {
    motivo: 'entradas raras: só quedan as que son un dominio',
    gardado: { permitidas: ['exemplo.com', 123, null, '', '*', 'com', 'outra.com'] },
    esperado: ['exemplo.com', 'outra.com'],
  },
];

// Cada caso: as webs permitidas antes e despois, se protexe menos e por que
const CASOS_PROTEXE_MENOS =
[
  {
    motivo: 'sen cambios, non',
    antes: ['exemplo.com'],
    despois: ['exemplo.com'],
    esperado: false,
  },
  {
    motivo: 'as mesmas webs noutra orde, non',
    antes: ['exemplo.com', 'outra.com'],
    despois: ['outra.com', 'exemplo.com'],
    esperado: false,
  },
  {
    motivo: 'engadir unha web, si',
    antes: [],
    despois: ['exemplo.com'],
    esperado: true,
  },
  {
    motivo: 'quitar unha web, non',
    antes: ['exemplo.com'],
    despois: [],
    esperado: false,
  },
  {
    motivo: 'quitar unha e engadir outra, si',
    antes: ['exemplo.com'],
    despois: ['outra.com'],
    esperado: true,
  },
  {
    motivo: 'engadir un subdominio dunha web xa permitida, non',
    antes: ['exemplo.com'],
    despois: ['exemplo.com', 'xogos.exemplo.com'],
    esperado: false,
  },
  {
    motivo: 'pasar da web enteira a un subdominio, non',
    antes: ['exemplo.com'],
    despois: ['xogos.exemplo.com'],
    esperado: false,
  },
  {
    motivo: 'pasar dun subdominio á web enteira, si',
    antes: ['xogos.exemplo.com'],
    despois: ['exemplo.com'],
    esperado: true,
  },
];

// Cada caso: un estado e se nel se pode engadir unha web
const CASOS_ESTADO: { estado: Estado; esperado: boolean }[] =
[
  { estado: 'activa', esperado: false },
  { estado: 'pausaPedida', esperado: false },
  { estado: 'enPausa', esperado: true },
];


describe('axustesPorDefecto', () =>
{
  it('cada chamada dá unha lista nova', () =>
  {
    const primeiros = axustesPorDefecto();
    primeiros.permitidas.push('exemplo.com');

    const segundos = axustesPorDefecto();

    expect(segundos.permitidas).toEqual([]);
  });
});


describe('comprobarAxustes', () =>
{
  for (const caso of CASOS_COMPROBAR)
  {
    it(caso.motivo, () =>
    {
      const resultado = comprobarAxustes(caso.gardado);

      expect(resultado).toEqual({ permitidas: caso.esperado });
    });
  }
});


describe('protexeMenos, coas webs permitidas', () =>
{
  for (const caso of CASOS_PROTEXE_MENOS)
  {
    it(caso.motivo, () =>
    {
      const resultado = protexeMenos({ permitidas: caso.antes }, { permitidas: caso.despois });

      expect(resultado).toBe(caso.esperado);
    });
  }
});


describe('podeCambiarAxustes', () =>
{
  const sen = { permitidas: [] };
  const con = { permitidas: ['exemplo.com'] };

  for (const caso of CASOS_ESTADO)
  {
    it('engadir unha web, en ' + caso.estado + ': ' + caso.esperado, () =>
    {
      const resultado = podeCambiarAxustes(sen, con, caso.estado);

      expect(resultado).toBe(caso.esperado);
    });

    it('quitar unha web, en ' + caso.estado + ': true', () =>
    {
      const resultado = podeCambiarAxustes(con, sen, caso.estado);

      expect(resultado).toBe(true);
    });
  }
});
