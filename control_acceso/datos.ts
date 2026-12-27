// Datos do control de acceso gardados en chrome.storage.local: os seus
// nomes, os valores por defecto e as funcións para lelos e gardalos.
//
// Gárdanse estes datos:
//   espera        → duración da espera antes dunha pausa, en milisegundos
//   pausaDesde    → hora á que empeza a pausa pedida (se hai)
//   pausaAta      → hora á que acaba esa pausa (se hai)
//   axustes       → o que se bloquea: as webs permitidas, as listas, a
//                   análise do contido e o seu nivel (se se cambiou algo)
//   clave         → clave TOTP da persoa de apoio (se hai)
//   ultimoPaso    → último paso TOTP usado (se hai)
//   fallos        → códigos incorrectos seguidos (se hai)
//   bloqueadoAta  → hora ata a que non se aceptan códigos (se houbo
//                   un bloqueo)
//
// Ao instalar a extensión, o almacenamento está baleiro. Se se le un
// dato que aínda non se gardou, chega undefined, e lerDatos() pon no
// seu lugar o valor por defecto (por exemplo, 1 hora de espera). Por iso
// non fai falta gardar nada ao instalar.

import type { Pausa } from '@/control_acceso/estado';     // horas dunha pausa
import { eClaveValida } from '@/control_acceso/totp';     // comprobar a clave
import type { Intentos } from '@/control_acceso/intentos'; // datos do límite de intentos
import { comprobarAxustes } from '@/control_acceso/axustes'; // comprobar os axustes
import type { Axustes } from '@/control_acceso/axustes';     // axustes do que se bloquea


// Unidades de tempo, en milisegundos
const MINUTO = 60 * 1000;
const HORA = 60 * MINUTO;

// Unha opción que se pode escoller na páxina de opcións: a súa duración
// e o texto que se mostra
export interface Opcion
{
  duracion: number;
  texto: string;
}

// Esperas que se poden escoller. A máis curta é a de defecto.
const ESPERAS: Opcion[] =
[
  { duracion: HORA, texto: '1 hora' },
  { duracion: 12 * HORA, texto: '12 horas' },
  { duracion: 24 * HORA, texto: '24 horas' },
];

// Duracións de pausa que se poden escoller
const PAUSAS: Opcion[] =
[
  { duracion: 15 * MINUTO, texto: '15 minutos' },
  { duracion: HORA, texto: '1 hora' },
];

// As mesmas opcións en minutos, para probar en modo desenvolvemento
// (npm run build:dev) sen esperar horas
const ESPERAS_PROBA: Opcion[] =
[
  { duracion: MINUTO, texto: '1 minuto' },
  { duracion: 2 * MINUTO, texto: '2 minutos' },
  { duracion: 3 * MINUTO, texto: '3 minutos' },
];

const PAUSAS_PROBA: Opcion[] =
[
  { duracion: MINUTO, texto: '1 minuto' },
  { duracion: 2 * MINUTO, texto: '2 minutos' },
];

// Tempo que se deixan de aceptar códigos despois de demasiados fallos
// seguidos, e o mesmo para probar en modo desenvolvemento
const BLOQUEO = 5 * MINUTO;
const BLOQUEO_PROBA = MINUTO;

// Datos que devolve lerDatos(), xa comprobados
export interface Datos
{
  espera: number;
  pausaDesde: number | null;
  pausaAta: number | null;
  axustes: Axustes;
}

// Estado da clave gardada:
//   ningunha → non hai persoa de apoio
//   valida   → hai persoa e a clave vale
//   invalida → hai algo gardado que non é unha clave válida: cóntase
//              como se houbese persoa, pero ningún código vale
export type EstadoClave = 'ningunha' | 'valida' | 'invalida';

// Datos que devolve lerPersoa(), xa comprobados. Van á parte de Datos
// porque só os usa a páxina de opcións: o resto da extensión nunca le
// a clave.
export interface Persoa
{
  estadoClave: EstadoClave;
  clave: string | null;
  ultimoPaso: number | null;
  intentos: Intentos;
}


/**
 * Devolve as esperas que se poden escoller, segundo o modo.
 * Na versión final, Vite cambia import.meta.env.DEV por false.
 */
export function opcionsDeEspera(): Opcion[]
{
  if (import.meta.env.DEV)
  {
    return ESPERAS_PROBA;
  }

  return ESPERAS;
}


/**
 * Devolve as duracións de pausa que se poden escoller, segundo o modo.
 */
export function opcionsDePausa(): Opcion[]
{
  if (import.meta.env.DEV)
  {
    return PAUSAS_PROBA;
  }

  return PAUSAS;
}


/**
 * Devolve o tempo que se deixan de aceptar códigos, segundo o modo.
 */
export function duracionDoBloqueo(): number
{
  if (import.meta.env.DEV)
  {
    return BLOQUEO_PROBA;
  }

  return BLOQUEO;
}


/**
 * Comproba a espera lida do almacenamento.
 *
 * @param valor - o que había gardado (undefined se nunca se gardou)
 */
function comprobarEspera(valor: unknown): number
{
  const opcions = opcionsDeEspera();

  // Buscar a espera máis curta (a de defecto) e a máis longa (a máis
  // segura). Ao empezar, calquera opción é máis curta ca Infinity e
  // máis longa ca 0.
  let maisCurta = Infinity;
  let maisLonga = 0;

  for (const opcion of opcions)
  {
    if (opcion.duracion < maisCurta)
    {
      maisCurta = opcion.duracion;
    }

    if (opcion.duracion > maisLonga)
    {
      maisLonga = opcion.duracion;
    }
  }

  // Nunca se gardou: a espera por defecto
  if (valor === undefined)
  {
    return maisCurta;
  }

  // É unha das opcións: vale tal cal
  for (const opcion of opcions)
  {
    if (opcion.duracion === valor)
    {
      return opcion.duracion;
    }
  }

  // Dato raro: a espera máis longa
  return maisLonga;
}


/**
 * Comproba unha hora da pausa lida do almacenamento: se non é un
 * número, é coma se non houbese pausa.
 *
 * @param valor - o que había gardado (undefined se nunca se gardou)
 */
function comprobarHora(valor: unknown): number | null
{
  if (typeof valor !== 'number')
  {
    return null;
  }

  return valor;
}


/**
 * Comproba a clave lida do almacenamento: devólvea se é válida e, se
 * non, devolve null.
 *
 * @param valor - o que había gardado (undefined se nunca se gardou)
 */
function comprobarClave(valor: unknown): string | null
{
  if (typeof valor !== 'string')
  {
    return null;
  }

  if (!eClaveValida(valor))
  {
    return null;
  }

  return valor;
}


/**
 * Comproba o último paso usado: ten que ser un enteiro non negativo.
 * Se non, é coma se aínda non se usase ningún.
 *
 * @param valor - o que había gardado (undefined se nunca se gardou)
 */
function comprobarPaso(valor: unknown): number | null
{
  if (typeof valor !== 'number')
  {
    return null;
  }

  if (!Number.isSafeInteger(valor) || valor < 0)
  {
    return null;
  }

  return valor;
}


/**
 * Comproba os fallos seguidos: teñen que ser un enteiro non negativo.
 * Se non, cóntanse desde 0.
 *
 * @param valor - o que había gardado (undefined se nunca se gardou)
 */
function comprobarFallos(valor: unknown): number
{
  if (typeof valor !== 'number')
  {
    return 0;
  }

  if (!Number.isSafeInteger(valor) || valor < 0)
  {
    return 0;
  }

  return valor;
}


/**
 * Comproba a hora do bloqueo: ten que ser un número normal. Se non, é
 * coma se nunca se chegase ao máximo de fallos.
 *
 * @param valor - o que había gardado (undefined se nunca se gardou)
 */
function comprobarBloqueo(valor: unknown): number | null
{
  if (typeof valor !== 'number')
  {
    return null;
  }

  // Infinity deixaría os códigos bloqueados para sempre
  if (!Number.isFinite(valor))
  {
    return null;
  }

  return valor;
}


/**
 * Le os datos do control de acceso e compróbaos.
 */
export async function lerDatos(): Promise<Datos>
{
  // Ler os datos dunha vez. Os que nunca se gardaron non aparecen no
  // resultado.
  const gardados = await browser.storage.local.get(['espera', 'pausaDesde', 'pausaAta', 'axustes']);

  // Comprobar cada valor
  const espera = comprobarEspera(gardados.espera);
  const pausaDesde = comprobarHora(gardados.pausaDesde);
  const pausaAta = comprobarHora(gardados.pausaAta);
  const axustes = comprobarAxustes(gardados.axustes);

  return {
    espera: espera,
    pausaDesde: pausaDesde,
    pausaAta: pausaAta,
    axustes: axustes,
  };
}


/**
 * Garda unha espera nova. Quen chama ten que comprobar antes que se
 * pode poñer (podeCambiarEspera).
 *
 * @param espera - duración da espera, en milisegundos
 */
export async function gardarEspera(espera: number): Promise<void>
{
  await browser.storage.local.set({ espera: espera });
}


/**
 * Garda os axustes do que se bloquea, todos xuntos. Quen chama ten que
 * comprobar antes que se poden cambiar (podeCambiarAxustes).
 *
 * @param axustes - axustes novos
 */
export async function gardarAxustes(axustes: Axustes): Promise<void>
{
  await browser.storage.local.set({ axustes: axustes });
}


/**
 * Garda as horas dunha pausa pedida.
 *
 * @param pausa - horas de inicio e final
 */
export async function gardarPausa(pausa: Pausa): Promise<void>
{
  // As dúas horas nunha soa escritura: quen escoita os cambios
  // (storage.onChanged) recibe as dúas xuntas e nunca ve só unha
  const novos =
  {
    pausaDesde: pausa.desde,
    pausaAta: pausa.ata,
  };

  await browser.storage.local.set(novos);
}


/**
 * Borra a pausa: ao reactivar, ao cancelar unha pausa pedida, ou cando
 * o service worker limpa unha pausa que xa acabou.
 */
export async function borrarPausa(): Promise<void>
{
  await browser.storage.local.remove(['pausaDesde', 'pausaAta']);
}


/**
 * Le os datos da persoa de apoio e compróbaos.
 */
export async function lerPersoa(): Promise<Persoa>
{
  const gardados = await browser.storage.local.get(['clave', 'ultimoPaso', 'fallos', 'bloqueadoAta']);

  const clave = comprobarClave(gardados.clave);
  const ultimoPaso = comprobarPaso(gardados.ultimoPaso);

  const intentos =
  {
    fallos: comprobarFallos(gardados.fallos),
    bloqueadoAta: comprobarBloqueo(gardados.bloqueadoAta),
  };

  // Se a clave non vale pero hai algo gardado, é inválida: ante a
  // dúbida, cóntase como se houbese persoa
  let estadoClave: EstadoClave;

  if (clave !== null)
  {
    estadoClave = 'valida';
  }
  else if (gardados.clave === undefined)
  {
    estadoClave = 'ningunha';
  }
  else
  {
    estadoClave = 'invalida';
  }

  return {
    estadoClave: estadoClave,
    clave: clave,
    ultimoPaso: ultimoPaso,
    intentos: intentos,
  };
}


/**
 * Garda a persoa de apoio, despois de que confirme o primeiro código.
 *
 * @param clave - clave nova
 * @param paso - paso do código que confirmou: queda xa usado
 */
export async function gardarPersoa(clave: string, paso: number): Promise<void>
{
  // As dúas nunha soa escritura, coma na pausa
  const novos =
  {
    clave: clave,
    ultimoPaso: paso,
  };

  await browser.storage.local.set(novos);
}


/**
 * Garda unha pausa que empeza xa, despois dun código correcto da persoa
 * de apoio: as horas da pausa, o paso do código, que queda usado, e
 * os fallos a 0.
 *
 * @param pausa - horas de inicio e final
 * @param paso - paso do código correcto
 */
export async function gardarPausaConCodigo(pausa: Pausa, paso: number): Promise<void>
{
  // Todo nunha soa escritura: quen escoita os cambios recibe a pausa e
  // o código usado xuntos
  const novos =
  {
    pausaDesde: pausa.desde,
    pausaAta: pausa.ata,
    ultimoPaso: paso,
    fallos: 0,
  };

  await browser.storage.local.set(novos);
}


/**
 * Garda os datos do límite de intentos despois dun código incorrecto,
 * tal como os calcula anotarFallo().
 *
 * @param intentos - fallos seguidos e hora do bloqueo
 */
export async function gardarIntentos(intentos: Intentos): Promise<void>
{
  // Se nunca houbo bloqueo, só os fallos: así non se garda un null
  if (intentos.bloqueadoAta === null)
  {
    await browser.storage.local.set({ fallos: intentos.fallos });
    return;
  }

  const novos =
  {
    fallos: intentos.fallos,
    bloqueadoAta: intentos.bloqueadoAta,
  };

  await browser.storage.local.set(novos);
}


/**
 * Borra a persoa de apoio: a clave, o último paso usado e os datos
 * do límite de intentos.
 */
export async function borrarPersoa(): Promise<void>
{
  await browser.storage.local.remove(['clave', 'ultimoPaso', 'fallos', 'bloqueadoAta']);
}
