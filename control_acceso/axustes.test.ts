// Probas dos axustes do que se bloquea. Execútanse con: npm test

import { describe, expect, it } from 'vitest';       // funcións para escribir probas
import
{
  axustesPorDefecto,
  comprobarAxustes,
  protexeMenos,
  podeCambiarAxustes,
} from '@/control_acceso/axustes';                   // funcións que se proban
import type { Axustes } from '@/control_acceso/axustes';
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

// Cada caso: o que hai gardado nunha lista, se queda activada e por que
const CASOS_COMPROBAR_LISTA =
[
  { motivo: 'nunca se gardou: activada', gardado: undefined, esperado: true },
  { motivo: 'true: activada', gardado: true, esperado: true },
  { motivo: 'false: desactivada', gardado: false, esperado: false },
  { motivo: 'un texto: activada', gardado: 'false', esperado: true },
  { motivo: 'un número: activada', gardado: 0, esperado: true },
  { motivo: 'null: activada', gardado: null, esperado: true },
];

// Listas que se poden desactivar
const LISTAS: ('hagezi' | 'marcas')[] = ['hagezi', 'marcas'];

// Cada caso: un estado e se nel se pode cambiar algo que protexe menos
const CASOS_ESTADO: { estado: Estado; esperado: boolean }[] =
[
  { estado: 'activa', esperado: false },
  { estado: 'pausaPedida', esperado: false },
  { estado: 'enPausa', esperado: true },
];


// Axustes por defecto, pero con estas webs permitidas
function conPermitidas(permitidas: string[]): Axustes
{
  return { ...axustesPorDefecto(), permitidas: permitidas };
}


// Axustes por defecto, pero con esa lista desactivada
function conListaDesactivada(lista: 'hagezi' | 'marcas'): Axustes
{
  const axustes = axustesPorDefecto();
  axustes[lista] = false;

  return axustes;
}


describe('axustesPorDefecto', () =>
{
  it('sen webs permitidas e coas listas activadas', () =>
  {
    expect(axustesPorDefecto()).toEqual({ permitidas: [], hagezi: true, marcas: true });
  });

  it('cada chamada dá unha lista nova', () =>
  {
    const primeiros = axustesPorDefecto();
    primeiros.permitidas.push('exemplo.com');

    const segundos = axustesPorDefecto();

    expect(segundos.permitidas).toEqual([]);
  });
});


describe('comprobarAxustes, coas webs permitidas', () =>
{
  for (const caso of CASOS_COMPROBAR)
  {
    it(caso.motivo, () =>
    {
      const resultado = comprobarAxustes(caso.gardado);

      expect(resultado).toEqual(conPermitidas(caso.esperado));
    });
  }
});


describe('comprobarAxustes, coas listas', () =>
{
  for (const lista of LISTAS)
  {
    for (const caso of CASOS_COMPROBAR_LISTA)
    {
      it(lista + ', ' + caso.motivo, () =>
      {
        const resultado = comprobarAxustes({ [lista]: caso.gardado });

        expect(resultado[lista]).toBe(caso.esperado);
      });
    }
  }
});


describe('protexeMenos, coas webs permitidas', () =>
{
  for (const caso of CASOS_PROTEXE_MENOS)
  {
    it(caso.motivo, () =>
    {
      const resultado = protexeMenos(conPermitidas(caso.antes), conPermitidas(caso.despois));

      expect(resultado).toBe(caso.esperado);
    });
  }
});


describe('protexeMenos, coas listas', () =>
{
  for (const lista of LISTAS)
  {
    it('desactivar ' + lista + ', si', () =>
    {
      const resultado = protexeMenos(axustesPorDefecto(), conListaDesactivada(lista));

      expect(resultado).toBe(true);
    });

    it('activar ' + lista + ', non', () =>
    {
      const resultado = protexeMenos(conListaDesactivada(lista), axustesPorDefecto());

      expect(resultado).toBe(false);
    });
  }

  it('activar unha lista e desactivar a outra, si', () =>
  {
    const resultado = protexeMenos(conListaDesactivada('hagezi'), conListaDesactivada('marcas'));

    expect(resultado).toBe(true);
  });
});


describe('podeCambiarAxustes', () =>
{
  const sen = axustesPorDefecto();
  const con = conPermitidas(['exemplo.com']);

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

    for (const lista of LISTAS)
    {
      it('desactivar ' + lista + ', en ' + caso.estado + ': ' + caso.esperado, () =>
      {
        const resultado = podeCambiarAxustes(sen, conListaDesactivada(lista), caso.estado);

        expect(resultado).toBe(caso.esperado);
      });

      it('activar ' + lista + ', en ' + caso.estado + ': true', () =>
      {
        const resultado = podeCambiarAxustes(conListaDesactivada(lista), sen, caso.estado);

        expect(resultado).toBe(true);
      });
    }
  }
});
