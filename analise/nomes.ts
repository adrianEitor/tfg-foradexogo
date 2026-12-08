// Parte en palabras os nomes internos dos elementos da páxina (atributos
// class e id), para buscar neles coma no resto das listas.

import { normalizar } from '@/analise/normalizar';   // mesma forma ca as listas


/**
 * Devolve as palabras dun nome interno, normalizadas e separadas por
 * un só espazo.
 *
 * Os programadores xuntan as palabras de varias formas: con maiúsculas
 * (betSlip, VIPBonus), con guións ou guións baixos (bet-slip, bet_slip)
 * e con números (slots2)
 */
export function partirNome(nome: string): string
{
  // 1. Separar as palabras unidas cunha maiúscula. Nas expresións:
  //      \p{Ll}   unha letra minúscula
  //      \p{Lu}   unha letra maiúscula
  //      ( )      garda o que atopa, para volver poñelo
  //      $1 $2    o que gardou cada paréntese, cun espazo entre os dous
  //
  //    1a. Unha minúscula seguida dunha maiúscula: aí empeza unha palabra
  //        nova. «betSlip» → a «t» vai antes da «S» → «bet Slip»
  const minusculaMaiuscula = nome.replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2');

  //    1b. Unha maiúscula seguida doutra maiúscula e dunha minúscula. Pasa
  //        cando a palabra anterior vai toda en maiúsculas (unha sigla),
  //        e a regra 1a non a separa porque non hai ningunha minúscula
  //        diante. A maiúscula que vai antes da minúscula é a primeira
  //        letra da palabra seguinte:
  //        «VIPBonus» → a «P» vai antes de «Bo» → «VIP Bonus»
  //        «BETSlip»  → a «T» vai antes de «Sl» → «BET Slip»
  //        Unha palabra toda en maiúsculas («BETS») non se toca.
  const senMaiusculas = minusculaMaiuscula.replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, '$1 $2');

  // 2. Separar as letras dos números nos dous sentidos:
  //    «slots2» → «slots 2» e «2col» → «2 col»
  const letraNumero = senMaiusculas.replace(/(\p{L})(\p{N})/gu, '$1 $2');
  const numeroLetra = letraNumero.replace(/(\p{N})(\p{L})/gu, '$1 $2');

  // 3. Normalizar coma o texto: minúsculas, e os guións e guións
  //    baixos pasan a ser espazos («bet-slip__item» → «bet slip item»)
  const resultado = normalizar(numeroLetra);

  return resultado;
}
