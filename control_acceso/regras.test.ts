// Probas das regras de bloqueo que debe haber. Execútanse con: npm test

import { readFileSync } from 'node:fs';              // ler os ficheiros de regras
import { describe, expect, it } from 'vitest';       // funcións para escribir probas
import
{
  repartirGrupos,
  regrasDinamicas,
} from '@/control_acceso/regras';                    // funcións que se proban


// Os tres grupos de regras do manifesto
const TODOS = ['dgoj', 'hagezi', 'marcas'];


describe('repartirGrupos', () =>
{
  it('activa: actívanse todos', () =>
  {
    const reparto = repartirGrupos(TODOS, 'activa');

    expect(reparto).toEqual({ activar: TODOS, desactivar: [] });
  });

  it('pausa pedida: seguen todos activos', () =>
  {
    const reparto = repartirGrupos(TODOS, 'pausaPedida');

    expect(reparto).toEqual({ activar: TODOS, desactivar: [] });
  });

  it('en pausa: desactívanse todos', () =>
  {
    const reparto = repartirGrupos(TODOS, 'enPausa');

    expect(reparto).toEqual({ activar: [], desactivar: TODOS });
  });
});


describe('regrasDinamicas', () =>
{
  it('sen webs permitidas, ningunha regra', () =>
  {
    const regras = regrasDinamicas({ permitidas: [] });

    expect(regras).toEqual([]);
  });

  it('con webs permitidas, unha soa regra que as deixa pasar', () =>
  {
    const permitidas = ['exemplo.com', 'xogos.outra.com'];

    const regras = regrasDinamicas({ permitidas: permitidas });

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
      const [permitidas] = regrasDinamicas({ permitidas: ['exemplo.com'] });
      const texto = readFileSync('public/rules/' + grupo + '.json', 'utf-8');
      const regrasDaLista = JSON.parse(texto);

      for (const regra of regrasDaLista)
      {
        expect(permitidas?.priority).toBeGreaterThan(regra.priority);
      }
    });
  }
});
