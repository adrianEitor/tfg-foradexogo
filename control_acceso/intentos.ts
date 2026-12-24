// Límite de intentos para os códigos da persoa de apoio. Despois de
// varios códigos incorrectos seguidos, a extensión deixa de aceptar
// códigos durante un tempo: así non se pode adiviñar un código probando
// moitos.
//
// Estas funcións só fan cálculos: os datos e a hora actual chegan como
// parámetros. Gardar os datos faino a páxina de opcións con datos.ts.
//
// Regras:
//   - Cada código incorrecto suma un fallo, salvo se se repite o mesmo
//     seguido. Un acerto pon os fallos a 0; o paso do tempo, non.
//   - Ao chegar ao máximo de fallos seguidos, a extensión deixa de
//     aceptar códigos ata unha hora, e os fallos volven a 0.
//   - Mentres non acepta códigos, os que se escriben non se comproban
//     nin contan como fallo.
//   - Un código que xa se usou non conta como fallo nin pon os fallos
//     a 0.


// Fallos seguidos que fan que se deixen de aceptar códigos
export const MAXIMO_FALLOS = 5;


// Datos do límite de intentos:
//   fallos        → códigos incorrectos seguidos desde o último acerto
//   bloqueadoAta  → hora ata a que non se aceptan códigos, ou null se
//                   nunca se chegou ao máximo de fallos
export interface Intentos
{
  fallos: number;
  bloqueadoAta: number | null;
}


/**
 * Di se agora se deixan de aceptar códigos.
 *
 * Unha hora xa pasada non hai que borrala: deixa de bloquear por si soa.
 *
 * @param bloqueadoAta - hora ata a que non se aceptan códigos, ou null
 * @param agora - hora actual
 */
export function estaBloqueado(bloqueadoAta: number | null, agora: number): boolean
{
  // Nunca se chegou ao máximo de fallos
  if (bloqueadoAta === null)
  {
    return false;
  }

  // Bloqueado desde que se chegou ao máximo ata xusto antes da hora
  if (agora < bloqueadoAta)
  {
    return true;
  }

  return false;
}


/**
 * Calcula os datos do límite de intentos despois dun código incorrecto.
 *
 * Quen chama só a usa se o código se comprobou: mentres está bloqueado
 * non se comproba ningún.
 *
 * @param intentos - datos actuais do límite de intentos
 * @param bloqueo - tempo que se deixan de aceptar códigos, en milisegundos
 * @param agora - hora actual
 */
export function anotarFallo(intentos: Intentos, bloqueo: number, agora: number): Intentos
{
  const fallos = intentos.fallos + 1;

  // Chegouse ao máximo: deixan de aceptarse códigos e a conta empeza de
  // novo. Con >= tamén se bloquea se o dato gardado xa pasaba do máximo.
  if (fallos >= MAXIMO_FALLOS)
  {
    return {
      fallos: 0,
      bloqueadoAta: agora + bloqueo,
    };
  }

  // Aínda non: só suma o fallo. A hora do bloqueo anterior, se houbo,
  // queda como estaba.
  return {
    fallos: fallos,
    bloqueadoAta: intentos.bloqueadoAta,
  };
}
