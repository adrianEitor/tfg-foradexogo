// Axustes do que se bloquea: o que a persona pode cambiar na páxina de
// opcións para que a extensión bloquee máis ou menos.
//
// Regra: o que protexe máis pódese cambiar sempre; o que protexe menos,
// só durante unha pausa.
//
// Estas funcións só fan cálculos: os axustes e o estado chegan como
// parámetros. Lelos e gardalos faise en datos.ts.

import { limparDominio, estaPermitido } from '@/control_acceso/dominios';   // dominios das webs permitidas
import type { Estado } from '@/control_acceso/estado';                      // estado da protección
import { limiteDoNivel } from '@/analise/puntuacion';                       // puntos para bloquear en cada nivel
import type { NivelDeteccion } from '@/analise/puntuacion';


// Axustes que se poden cambiar:
//   permitidas     → dominios das webs que non se bloquean
//   hagezi         → se a lista HaGeZi está activada
//   marcas         → se a lista das marcas está activada
//   contido        → se a análise do contido está activada
//   nivelDeteccion → canto bloquea a análise do contido
// A lista da DGOJ non está aquí porque non se pode desactivar.
export interface Axustes
{
  permitidas: string[];
  hagezi: boolean;
  marcas: boolean;
  contido: boolean;
  nivelDeteccion: NivelDeteccion;
}

// Nivel de detección que hai ao instalar a extensión
const NIVEL_POR_DEFECTO: NivelDeteccion = 'medio';


/**
 * Devolve os axustes por defecto: os que hai ao instalar a extensión.
 *
 * É unha función e non unha constante para que cada chamada dea unha
 * lista nova: se se compartise, cambiala nun sitio cambiaríaa en todos.
 */
export function axustesPorDefecto(): Axustes
{
  return {
    permitidas: [],
    hagezi: true,
    marcas: true,
    contido: true,
    nivelDeteccion: NIVEL_POR_DEFECTO,
  };
}


/**
 * Comproba a lista de webs permitidas lida do almacenamento. As entradas
 * que non son un dominio descártanse: ante a dúbida, a web bloquéase.
 *
 * @param valor - o que había gardado (undefined se nunca se gardou)
 */
function comprobarPermitidas(valor: unknown): string[]
{
  const permitidas: string[] = [];

  // Non é unha lista: coma se non houbese ningunha web permitida
  if (!Array.isArray(valor))
  {
    return permitidas;
  }

  for (const entrada of valor)
  {
    if (typeof entrada !== 'string')
    {
      continue;
    }

    const limpo = limparDominio(entrada);

    if (limpo.dominio !== null)
    {
      permitidas.push(limpo.dominio);
    }
  }

  return permitidas;
}


/**
 * Di se unha lista ou a análise do contido quedan activadas, segundo o que
 * se leu do almacenamento. Só un false as desactiva: se o dato falta ou é
 * raro, quedan activadas.
 *
 * @param valor - o que había gardado (undefined se nunca se gardou)
 */
function quedaActivado(valor: unknown): boolean
{
  return valor !== false;
}


/**
 * Comproba un nivel de detección, lido do almacenamento ou dun control da
 * páxina de opcións. Se falta ou é raro, queda o nivel por defecto.
 *
 * @param valor - o que se leu (undefined se nunca se gardou)
 */
export function comprobarNivel(valor: unknown): NivelDeteccion
{
  if (valor === 'baixo' || valor === 'medio' || valor === 'alto')
  {
    return valor;
  }

  return NIVEL_POR_DEFECTO;
}


/**
 * Comproba os axustes lidos do almacenamento. O que falta ou é raro queda
 * co valor por defecto.
 *
 * @param valor - o que había gardado (undefined se nunca se gardou)
 */
export function comprobarAxustes(valor: unknown): Axustes
{
  // Non é un obxecto: nada que aproveitar. En JavaScript typeof null
  // tamén é 'object', por iso se mira á parte.
  if (typeof valor !== 'object' || valor === null)
  {
    return axustesPorDefecto();
  }

  // Record<string, unknown>: un obxecto con campos dos que aínda non se
  // sabe que teñen dentro. Compróbase cada un.
  const gardados = valor as Record<string, unknown>;

  return {
    permitidas: comprobarPermitidas(gardados.permitidas),
    hagezi: quedaActivado(gardados.hagezi),
    marcas: quedaActivado(gardados.marcas),
    contido: quedaActivado(gardados.contido),
    nivelDeteccion: comprobarNivel(gardados.nivelDeteccion),
  };
}


/**
 * Di se uns axustes protexen menos ca outros nalgunha cousa.
 *
 * Cos parámetros ao revés di se protexen máis nalgunha cousa.
 *
 * @param antes - axustes de partida
 * @param despois - axustes que se comparan con eles
 */
export function protexeMenos(antes: Axustes, despois: Axustes): boolean
{
  // Webs permitidas: abonda con que unha non estivese permitida antes.
  // Mírase se estaba cuberta, non se estaba escrita: pasar de permitir
  // unha web enteira a permitir só un subdominio protexe máis.
  for (const permitida of despois.permitidas)
  {
    if (!estaPermitido(permitida, antes.permitidas))
    {
      return true;
    }
  }

  // Listas: abonda con que se desactivase unha
  if (antes.hagezi && !despois.hagezi)
  {
    return true;
  }

  if (antes.marcas && !despois.marcas)
  {
    return true;
  }

  // Análise do contido: se se desactivou
  if (antes.contido && !despois.contido)
  {
    return true;
  }

  // Nivel de detección: se agora fan falta máis puntos para bloquear
  const limiteAntes = limiteDoNivel(antes.nivelDeteccion);
  const limiteDespois = limiteDoNivel(despois.nivelDeteccion);

  if (limiteDespois > limiteAntes)
  {
    return true;
  }

  return false;
}


/**
 * Di se se poden cambiar os axustes no estado actual: o que protexe menos,
 * só en pausa; o demais, sempre.
 *
 * @param actuais - axustes gardados
 * @param novos - axustes que se queren gardar
 * @param estado - estado da protección
 */
export function podeCambiarAxustes(actuais: Axustes, novos: Axustes, estado: Estado): boolean
{
  // Cunha pausa pedida aínda non: a protección segue activa ata que
  // empeza
  if (protexeMenos(actuais, novos) && estado !== 'enPausa')
  {
    return false;
  }

  return true;
}
