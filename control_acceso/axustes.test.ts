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
import type { NivelDeteccion } from '@/analise/puntuacion';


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

// Cada caso: o que hai gardado nun axuste con interruptor, se queda
// activado e por que
const CASOS_COMPROBAR_ACTIVADO =
[
  { motivo: 'nunca se gardou: activado', gardado: undefined, esperado: true },
  { motivo: 'true: activado', gardado: true, esperado: true },
  { motivo: 'false: desactivado', gardado: false, esperado: false },
  { motivo: 'un texto: activado', gardado: 'false', esperado: true },
  { motivo: 'un número: activado', gardado: 0, esperado: true },
  { motivo: 'null: activado', gardado: null, esperado: true },
];

// Axustes que se cambian cun interruptor: as listas que se poden desactivar
// e a análise do contido
type AxusteConInterruptor = 'hagezi' | 'marcas' | 'contido';

const CON_INTERRUPTOR: AxusteConInterruptor[] = ['hagezi', 'marcas', 'contido'];

// Cada caso: o que hai gardado no nivel de detección, o nivel que se espera
// e por que
const CASOS_COMPROBAR_NIVEL =
[
  { motivo: 'nunca se gardou: medio', gardado: undefined, esperado: 'medio' },
  { motivo: 'baixo', gardado: 'baixo', esperado: 'baixo' },
  { motivo: 'medio', gardado: 'medio', esperado: 'medio' },
  { motivo: 'alto', gardado: 'alto', esperado: 'alto' },
  { motivo: 'outro texto: medio', gardado: 'Baixo', esperado: 'medio' },
  { motivo: 'un número: medio', gardado: 4, esperado: 'medio' },
  { motivo: 'null: medio', gardado: null, esperado: 'medio' },
];

// Cada caso: o nivel de detección antes e despois e se protexe menos
const CASOS_NIVEL: { antes: NivelDeteccion; despois: NivelDeteccion; esperado: boolean }[] =
[
  { antes: 'baixo', despois: 'baixo', esperado: false },
  { antes: 'baixo', despois: 'medio', esperado: false },
  { antes: 'baixo', despois: 'alto', esperado: false },
  { antes: 'medio', despois: 'baixo', esperado: true },
  { antes: 'medio', despois: 'medio', esperado: false },
  { antes: 'medio', despois: 'alto', esperado: false },
  { antes: 'alto', despois: 'baixo', esperado: true },
  { antes: 'alto', despois: 'medio', esperado: true },
  { antes: 'alto', despois: 'alto', esperado: false },
];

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


// Axustes por defecto, pero con ese desactivado
function conDesactivado(axuste: AxusteConInterruptor): Axustes
{
  const axustes = axustesPorDefecto();
  axustes[axuste] = false;

  return axustes;
}


// Axustes por defecto, pero con ese nivel de detección
function conNivel(nivel: NivelDeteccion): Axustes
{
  return { ...axustesPorDefecto(), nivelDeteccion: nivel };
}


describe('axustesPorDefecto', () =>
{
  it('sen webs permitidas, coas listas e a análise do contido activadas e o nivel medio', () =>
  {
    const esperados =
    {
      permitidas: [],
      hagezi: true,
      marcas: true,
      contido: true,
      nivelDeteccion: 'medio',
    };

    expect(axustesPorDefecto()).toEqual(esperados);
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


describe('comprobarAxustes, cos axustes con interruptor', () =>
{
  for (const axuste of CON_INTERRUPTOR)
  {
    for (const caso of CASOS_COMPROBAR_ACTIVADO)
    {
      it(axuste + ', ' + caso.motivo, () =>
      {
        const resultado = comprobarAxustes({ [axuste]: caso.gardado });

        expect(resultado[axuste]).toBe(caso.esperado);
      });
    }
  }
});


describe('comprobarAxustes, co nivel de detección', () =>
{
  for (const caso of CASOS_COMPROBAR_NIVEL)
  {
    it(caso.motivo, () =>
    {
      const resultado = comprobarAxustes({ nivelDeteccion: caso.gardado });

      expect(resultado.nivelDeteccion).toBe(caso.esperado);
    });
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


describe('protexeMenos, cos axustes con interruptor', () =>
{
  for (const axuste of CON_INTERRUPTOR)
  {
    it('desactivar ' + axuste + ', si', () =>
    {
      const resultado = protexeMenos(axustesPorDefecto(), conDesactivado(axuste));

      expect(resultado).toBe(true);
    });

    it('activar ' + axuste + ', non', () =>
    {
      const resultado = protexeMenos(conDesactivado(axuste), axustesPorDefecto());

      expect(resultado).toBe(false);
    });
  }

  it('activar unha lista e desactivar a outra, si', () =>
  {
    const resultado = protexeMenos(conDesactivado('hagezi'), conDesactivado('marcas'));

    expect(resultado).toBe(true);
  });

  it('activar unha lista e desactivar a análise do contido, si', () =>
  {
    const resultado = protexeMenos(conDesactivado('hagezi'), conDesactivado('contido'));

    expect(resultado).toBe(true);
  });
});


describe('protexeMenos, co nivel de detección', () =>
{
  for (const caso of CASOS_NIVEL)
  {
    it('de ' + caso.antes + ' a ' + caso.despois + ': ' + caso.esperado, () =>
    {
      const resultado = protexeMenos(conNivel(caso.antes), conNivel(caso.despois));

      expect(resultado).toBe(caso.esperado);
    });
  }

  it('aumentar o nivel e desactivar unha lista, si', () =>
  {
    const resultado = protexeMenos(axustesPorDefecto(), { ...conNivel('alto'), marcas: false });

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

    it('reducir o nivel de detección, en ' + caso.estado + ': ' + caso.esperado, () =>
    {
      const resultado = podeCambiarAxustes(sen, conNivel('baixo'), caso.estado);

      expect(resultado).toBe(caso.esperado);
    });

    it('aumentar o nivel de detección, en ' + caso.estado + ': true', () =>
    {
      const resultado = podeCambiarAxustes(sen, conNivel('alto'), caso.estado);

      expect(resultado).toBe(true);
    });

    for (const axuste of CON_INTERRUPTOR)
    {
      it('desactivar ' + axuste + ', en ' + caso.estado + ': ' + caso.esperado, () =>
      {
        const resultado = podeCambiarAxustes(sen, conDesactivado(axuste), caso.estado);

        expect(resultado).toBe(caso.esperado);
      });

      it('activar ' + axuste + ', en ' + caso.estado + ': true', () =>
      {
        const resultado = podeCambiarAxustes(conDesactivado(axuste), sen, caso.estado);

        expect(resultado).toBe(true);
      });
    }
  }
});
