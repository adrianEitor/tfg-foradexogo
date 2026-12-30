// Rexistro da actividade: cantas páxinas se bloquearon e cantas pausas se
// pediron, e desde cando se contan.
//
// No rexistro só van os totais: nin que webs se bloquearon nin cando.
//
// Gárdase en chrome.storage.local, nun só dato chamado rexistro, á parte
// dos do control de acceso (datos.ts): non cambia nada do que se bloquea.


// Nome da quenda para escribir no rexistro (ver sumarAoRexistro)
const QUENDA = 'rexistro';


// O que se garda:
//   desde    → hora á que se empezou a contar
//   bloqueos → páxinas bloqueadas
//   pausas   → pausas pedidas
export interface Rexistro
{
  desde: number;
  bloqueos: number;
  pausas: number;
}


/**
 * Di se un valor lido do almacenamento é un enteiro non negativo.
 *
 * @param valor - o que había gardado (undefined se nunca se gardou)
 */
function eEnteiroNonNegativo(valor: unknown): valor is number
{
  return Number.isSafeInteger(valor) && Number(valor) >= 0;
}


/**
 * Comproba o rexistro lido do almacenamento. Un total que falta ou é raro
 * queda en 0, e a hora de inicio, na actual.
 *
 * @param valor - o que había gardado (undefined se nunca se gardou)
 * @param agora - hora actual
 */
export function comprobarRexistro(valor: unknown, agora: number): Rexistro
{
  const rexistro: Rexistro =
  {
    desde: agora,
    bloqueos: 0,
    pausas: 0,
  };

  // Non é un obxecto: nada que aproveitar. En JavaScript typeof null
  // tamén é 'object', por iso se mira á parte.
  if (typeof valor !== 'object' || valor === null)
  {
    return rexistro;
  }

  // Aproveitar cada campo que sexa válido
  const gardado = valor as Record<string, unknown>;

  if (eEnteiroNonNegativo(gardado.desde))
  {
    rexistro.desde = gardado.desde;
  }

  if (eEnteiroNonNegativo(gardado.bloqueos))
  {
    rexistro.bloqueos = gardado.bloqueos;
  }

  if (eEnteiroNonNegativo(gardado.pausas))
  {
    rexistro.pausas = gardado.pausas;
  }

  return rexistro;
}


/**
 * Le o rexistro e compróbao.
 */
export async function lerRexistro(): Promise<Rexistro>
{
  const gardados = await browser.storage.local.get('rexistro');

  return comprobarRexistro(gardados.rexistro, Date.now());
}


/**
 * Suma aos totais do rexistro e gárdao.
 *
 * Para sumar hai que ler, calcular e gardar. Se dúas páxinas o fan á vez,
 * as dúas len o mesmo total e pérdese unha suma. navigator.locks dálles
 * quenda: a segunda espera a que remate a primeira.
 *
 * @param bloqueos - bloqueos que se suman
 * @param pausas - pausas que se suman
 */
async function sumarAoRexistro(bloqueos: number, pausas: number): Promise<void>
{
  await navigator.locks.request(QUENDA, async () =>
  {
    const rexistro = await lerRexistro();

    rexistro.bloqueos = rexistro.bloqueos + bloqueos;
    rexistro.pausas = rexistro.pausas + pausas;

    await browser.storage.local.set({ rexistro: rexistro });
  });
}


/**
 * Garda a hora de inicio do rexistro e os totais a 0, ao instalar a
 * extensión ou ao actualizala desde unha versión que non o tiña. Se xa hai
 * un rexistro, queda igual.
 */
export async function iniciarRexistro(): Promise<void>
{
  await sumarAoRexistro(0, 0);
}


/**
 * Suma unha páxina bloqueada.
 */
export async function sumarBloqueo(): Promise<void>
{
  await sumarAoRexistro(1, 0);
}


/**
 * Suma unha pausa pedida.
 */
export async function sumarPausa(): Promise<void>
{
  await sumarAoRexistro(0, 1);
}
