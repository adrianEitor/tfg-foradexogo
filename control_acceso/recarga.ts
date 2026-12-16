// Recarga das pestanas ao rematar a pausa. As regras de bloqueo e a
// análise do contido só empezan a actuar ao cargar unha páxina: o que
// se abriu durante a pausa segue á vista ata que se recarga.
//
// Estas funcións só deciden que hai que recargar; recargar faino o
// service worker (background.ts).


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
 * estaba desactivado: entón acaba de rematar unha pausa (ou reactivouse
 * a protección) e hai que recargar as pestanas.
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
