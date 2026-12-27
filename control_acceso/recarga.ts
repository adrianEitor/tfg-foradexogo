// Recarga das pestanas cando a protección aumenta (por exemplo, ao rematar
// unha pausa). As regras de bloqueo e a análise do contido só empezan a
// actuar ao cargar unha páxina: o que xa estaba aberto segue á vista ata
// que se recarga.
//
// Estas funcións só deciden cando e que hai que recargar; recargar faino o
// service worker (background.ts).

import { protexeMenos } from '@/control_acceso/axustes';  // comparar os axustes
import type { Axustes } from '@/control_acceso/axustes';


// Datos dunha pestana que fan falta para decidir se se recarga:
//   id          → sen el non se pode recargar
//   discarded   → Chrome durmiuna para aforrar memoria
//   url         → enderezo da páxina que ten cargada
//   pendingUrl  → enderezo que está empezando a cargar
// Unha pestana de Chrome (browser.tabs.Tab) ten estes campos e moitos
// máis; nas probas abonda con escribir estes catro.
export interface Pestana
{
  id?: number;
  discarded: boolean;
  url?: string;
  pendingUrl?: string;
}


/**
 * Di se unha pestana ten unha web que hai que recargar: só as de http
 * ou https que non están durmidas.
 *
 * @param pestana - a pestana que se mira
 */
function esPestanaRecargable(pestana: Pestana): boolean
{
  // Durmida: xa non ten a páxina cargada, e ao volver a ela cárgase de
  // novo coas regras activas. As conxeladas si se recargan: seguen
  // tendo a páxina cargada.
  if (pestana.discarded)
  {
    return false;
  }

  // Enderezo da pestana. Mentres carga a primeira páxina, url pode
  // estar baleira: entón vale o enderezo que está cargando.
  let enderezo = '';

  if (pestana.url !== undefined && pestana.url !== '')
  {
    enderezo = pestana.url;
  }
  else if (pestana.pendingUrl !== undefined)
  {
    enderezo = pestana.pendingUrl;
  }

  // Só webs: as páxinas do navegador (chrome://) e as da extensión,
  // como a de bloqueo, non se tocan
  if (enderezo.startsWith('http://'))
  {
    return true;
  }

  if (enderezo.startsWith('https://'))
  {
    return true;
  }

  return false;
}


/**
 * Escolle, entre todas as pestanas abertas, as que hai que recargar.
 *
 * @param pestanas - as pestanas de todas as fiestras
 * @returns os ids das que hai que recargar
 */
export function idsParaRecargar(pestanas: Pestana[]): number[]
{
  const ids: number[] = [];

  for (const pestana of pestanas)
  {
    // Sen id non se pode recargar: tabs.reload sen id recargaría a
    // pestana activa, que non é a que se quere
    if (pestana.id === undefined)
    {
      continue;
    }

    if (esPestanaRecargable(pestana))
    {
      ids.push(pestana.id);
    }
  }

  return ids;
}


/**
 * Di se, ao aplicar o estado, se activa algún grupo de regras que antes
 * estaba desactivado: rematou unha pausa ou activouse unha lista, e hai
 * que recargar as pestanas.
 *
 * Non vale mirar as horas da pausa: ao reactivar bórranse antes.
 *
 * @param activosAntes - grupos activos antes de aplicar o estado
 * @param activosDespois - grupos que deben quedar activos
 */
export function seActivaAlgunGrupo(activosAntes: string[], activosDespois: string[]): boolean
{
  for (const grupo of activosDespois)
  {
    if (!activosAntes.includes(grupo))
    {
      return true;
    }
  }

  return false;
}


/**
 * Di se os axustes que se acaban de gardar protexen máis ca os que había,
 * sen contar as listas. Se é así, hai que recargar as pestanas.
 *
 * As listas xa as detecta seActivaAlgunGrupo. Se contasen tamén aquí,
 * activar unha co service worker parado recargaría dúas veces: ao arrancar
 * e ao recibir o aviso do cambio.
 *
 * @param antes - axustes que había
 * @param despois - axustes que se acaban de gardar
 */
export function protexenMaisSenContarListas(antes: Axustes, despois: Axustes): boolean
{
  // Os de antes, pero coas listas de agora: así non hai diferenza nelas
  const antesCoasListasDeAgora: Axustes =
  {
    ...antes,
    hagezi: despois.hagezi,
    marcas: despois.marcas,
  };

  // Ao revés: se os de antes protexen menos, os de agora protexen máis
  return protexeMenos(despois, antesCoasListasDeAgora);
}
