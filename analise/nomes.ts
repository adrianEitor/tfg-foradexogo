// Parte en palabras os nomes internos dos elementos da páxina (atributos
// class e id), para buscar neles coma no resto das listas.

import { normalizar } from '@/analise/normalizar';   // mesma forma ca as listas


// Devolve as palabras dun nome interno, normalizadas e separadas por
// un só espazo
export function partirNome(nome: string): string
{
  // 1. Separar as palabras unidas cunha maiúscula: «betSlip» → «bet Slip».
  //    \p{Ll} é unha minúscula e \p{Lu} unha maiúscula; $1 e $2 son as
  //    dúas letras atopadas, que volven poñerse cun espazo entre elas.
  const senMaiusculas = nome.replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2');

  // 2. Separar as letras dos números nos dous sentidos:
  //    «slots2» → «slots 2» e «2col» → «2 col»
  const letraNumero = senMaiusculas.replace(/(\p{L})(\p{N})/gu, '$1 $2');
  const numeroLetra = letraNumero.replace(/(\p{N})(\p{L})/gu, '$1 $2');

  // 3. Normalizar coma o texto: minúsculas, e os guións e guións
  //    baixos pasan a ser espazos («bet-slip__item» → «bet slip item»)
  const resultado = normalizar(numeroLetra);

  return resultado;
}
