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


// Grupos de regras repartidos segundo o que hai que facer con eles
export interface Reparto
{
  activar: string[];
  desactivar: string[];
}


/**
 * Reparte os grupos de regras entre os que deben estar activos e os que
 * non: en pausa, ningún; se non, todos. Pedida a pausa, seguen activos ata
 * que acabe a espera.
 *
 * @param grupos - todos os grupos do manifesto
 * @param estado - estado da protección
 */
export function repartirGrupos(grupos: string[], estado: Estado): Reparto
{
  if (estado === 'enPausa')
  {
    return { activar: [], desactivar: grupos };
  }

  return { activar: grupos, desactivar: [] };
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
