// Regras de bloqueo que debe haber en cada momento.
//
// Hai de dous tipos:
//   - as listas (dgoj, hagezi e marcas): veñen incluídas na extensión, en
//     grupos que só se poden activar ou desactivar enteiros
//   - as dinámicas: créaas a extensión mentres funciona. Só hai unha, a
//     das webs permitidas.
//
// Estas funcións só deciden que regras debe haber; aplicalas faino o
// service worker (background.ts).

import type { Browser } from 'wxt/browser';               // tipos das regras de Chrome
import type { Axustes } from '@/control_acceso/axustes';  // axustes do que se bloquea
import type { Estado } from '@/control_acceso/estado';    // estado da protección


// Nome curto para o tipo dunha regra
type Regra = Browser.declarativeNetRequest.Rule;

// Id da regra das webs permitidas. Non choca cos das listas, que tamén
// empezan en 1: Chrome garda as regras dinámicas á parte, e os ids só
// teñen que ser distintos entre elas.
const ID_PERMITIDAS = 1;

// Prioridade da regra das webs permitidas. Se unha web está nunha lista e
// tamén permitida, Chrome aplica a regra de maior prioridade: ten que
// superar as das listas, que van do 1 ao 3 (scripts/build_rules.py).
const PRIORIDADE_PERMITIDAS = 10;


// Que grupos de regras hai que activar e cales desactivar
export interface DecisionGrupos
{
  activar: string[];
  desactivar: string[];
}


/**
 * Di se a lista dun grupo está activada nos axustes. A da DGOJ non se pode
 * desactivar: conta sempre como activada.
 *
 * @param grupo - id do grupo no manifesto
 * @param axustes - axustes do que se bloquea
 */
function estaActivada(grupo: string, axustes: Axustes): boolean
{
  if (grupo === 'hagezi')
  {
    return axustes.hagezi;
  }

  if (grupo === 'marcas')
  {
    return axustes.marcas;
  }

  return true;
}


/**
 * Decide que grupos de regras deben estar activos: en pausa, ningún; se
 * non, os das listas activadas nos axustes. Pedida a pausa, seguen activos
 * ata que acabe a espera.
 *
 * @param grupos - todos os grupos do manifesto
 * @param axustes - axustes do que se bloquea
 * @param estado - estado da protección
 */
export function decidirGrupos(grupos: string[], axustes: Axustes, estado: Estado): DecisionGrupos
{
  const activar: string[] = [];
  const desactivar: string[] = [];

  for (const grupo of grupos)
  {
    if (estado !== 'enPausa' && estaActivada(grupo, axustes))
    {
      activar.push(grupo);
    }
    else
    {
      desactivar.push(grupo);
    }
  }

  return { activar: activar, desactivar: desactivar };
}


/**
 * Devolve as regras dinámicas que debe haber: a das webs permitidas, ou
 * ningunha se non hai webs permitidas.
 *
 * É unha soa regra con todos os dominios. Cada dominio inclúe os seus
 * subdominios, igual que en estaPermitido().
 *
 * @param axustes - axustes do que se bloquea
 */
export function regrasDinamicas(axustes: Axustes): Regra[]
{
  // Chrome non acepta unha regra coa lista de dominios baleira
  if (axustes.permitidas.length === 0)
  {
    return [];
  }

  // «allow» deixa pasar o que outra regra bloquearía. Leva os dous tipos
  // que bloquean as listas: a páxina que se abre (main_frame) e os iframes
  // desa web (sub_frame), para que non se vexa a medias. As listas
  // necesitan unha regra por tipo porque a acción é distinta; aquí é a
  // mesma e abonda cunha.
  //
  // Se a páxina leva dentro iframes doutras webs, as listas séguenos
  // bloqueando. Por iso non se usa «allowAllRequests», que os permitiría.
  const permitidas: Regra =
  {
    id: ID_PERMITIDAS,
    priority: PRIORIDADE_PERMITIDAS,
    action: { type: 'allow' },
    condition:
    {
      requestDomains: axustes.permitidas,
      resourceTypes: ['main_frame', 'sub_frame'],
    },
  };

  return [permitidas];
}
