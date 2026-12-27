// Probas das regras de bloqueo que debe haber. Execútanse con: npm test

import { readFileSync } from 'node:fs';              // ler os ficheiros de regras
import { describe, expect, it } from 'vitest';       // funcións para escribir probas
import
{
  decidirGrupos,
  regrasDinamicas,
} from '@/control_acceso/regras';                    // funcións que se proban
import type { DecisionGrupos } from '@/control_acceso/regras';
import { axustesPorDefecto } from '@/control_acceso/axustes';  // axustes sen cambiar nada
import type { Axustes } from '@/control_acceso/axustes';
import type { Estado } from '@/control_acceso/estado';


// Os tres grupos de regras do manifesto
const TODOS = ['dgoj', 'hagezi', 'marcas'];


// Cada caso: as listas activadas, o estado, os grupos que deben quedar
// activos e desactivados, e por que
const CASOS_GRUPOS: { motivo: string; hagezi: boolean; marcas: boolean; estado: Estado; esperado: DecisionGrupos }[] =
[
  {
    motivo: 'activa, coas dúas listas: todos',
    hagezi: true,
    marcas: true,
    estado: 'activa',
    esperado: { activar: TODOS, desactivar: [] },
  },
  {
    motivo: 'activa, sen HaGeZi',
    hagezi: false,
    marcas: true,
    estado: 'activa',
    esperado: { activar: ['dgoj', 'marcas'], desactivar: ['hagezi'] },
  },
  {
    motivo: 'activa, sen marcas',
    hagezi: true,
    marcas: false,
    estado: 'activa',
    esperado: { activar: ['dgoj', 'hagezi'], desactivar: ['marcas'] },
  },
  {
    motivo: 'activa, sen ningunha das dúas: queda a DGOJ',
    hagezi: false,
    marcas: false,
    estado: 'activa',
    esperado: { activar: ['dgoj'], desactivar: ['hagezi', 'marcas'] },
  },
  {
    motivo: 'pausa pedida: igual ca activa',
    hagezi: false,
    marcas: true,
    estado: 'pausaPedida',
    esperado: { activar: ['dgoj', 'marcas'], desactivar: ['hagezi'] },
  },
  {
    motivo: 'en pausa: ningún, aínda que as listas estean activadas',
    hagezi: true,
    marcas: true,
    estado: 'enPausa',
    esperado: { activar: [], desactivar: TODOS },
  },
];


// Axustes por defecto, pero con estas webs permitidas
function conPermitidas(permitidas: string[]): Axustes
{
  return { ...axustesPorDefecto(), permitidas: permitidas };
}


describe('decidirGrupos', () =>
{
  for (const caso of CASOS_GRUPOS)
  {
    it(caso.motivo, () =>
    {
      const axustes = { ...axustesPorDefecto(), hagezi: caso.hagezi, marcas: caso.marcas };

      const decision = decidirGrupos(TODOS, axustes, caso.estado);

      expect(decision).toEqual(caso.esperado);
    });
  }
});


describe('regrasDinamicas', () =>
{
  it('sen webs permitidas, ningunha regra', () =>
  {
    const regras = regrasDinamicas(axustesPorDefecto());

    expect(regras).toEqual([]);
  });

  it('con webs permitidas, unha soa regra que as deixa pasar', () =>
  {
    const permitidas = ['exemplo.com', 'xogos.outra.com'];

    const regras = regrasDinamicas(conPermitidas(permitidas));

    expect(regras).toHaveLength(1);
    expect(regras[0]?.action.type).toBe('allow');
    expect(regras[0]?.condition.requestDomains).toEqual(permitidas);
    expect(regras[0]?.condition.resourceTypes).toEqual(['main_frame', 'sub_frame']);
  });

  // As prioridades das listas póñense en Python e a das permitidas en
  // TypeScript: se alguén cambia unha, esta proba avisa
  for (const grupo of TODOS)
  {
    it('a regra das permitidas gaña ás de ' + grupo, () =>
    {
      const [permitidas] = regrasDinamicas(conPermitidas(['exemplo.com']));
      const texto = readFileSync('public/rules/' + grupo + '.json', 'utf-8');
      const regrasDaLista = JSON.parse(texto);

      for (const regra of regrasDaLista)
      {
        expect(permitidas?.priority).toBeGreaterThan(regra.priority);
      }
    });
  }
});
