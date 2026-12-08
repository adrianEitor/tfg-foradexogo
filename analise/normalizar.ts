// Normalización do texto para a análise do contido.
//
// A mesma función prepara o texto das páxinas e as expresións das
// listas de data/contido/. Así as dúas partes quedan na mesma forma e
// pódense comparar sen que importen maiúsculas, tiles ou signos.
//
// Exemplo: «¡Consigue 50 GIROS-Gratis en Casino.es!»
//        → «consigue 50 giros gratis en casino es»


/**
 * Devolve o texto en minúsculas, sen tiles nin signos, coas palabras
 * separadas por un só espazo
 */
export function normalizar(texto: string): string
{
  // 1. Separar cada letra do seu acento (á → a + ´) e pasar a letras
  //    normais as letras con estilo (𝐜𝐚𝐬𝐢𝐧𝐨, ｃａｓｉｎｏ), que algunhas
  //    webs usan para esquivar filtros. Isto fai normalize('NFKD').
  const descompostas = texto.normalize('NFKD');

  // 2. Borrar os acentos soltos (\p{M}: marcas como ´ ou ~). A ñ queda
  //    en n: dá igual, porque o texto e as listas pasan polo mesmo proceso.
  const senTiles = descompostas.replace(/\p{M}/gu, '');

  // 3. Minúsculas: «GIROS» e «giros» son a mesma palabra. Vai despois
  //    do paso 1 porque as letras con estilo non teñen minúscula propia.
  const minusculas = senTiles.toLowerCase();

  // 4. Todo o que non sexa letra (\p{L}) ou número (\p{N}) pasa a ser un
  //    espazo: «giros-gratis» → «giros gratis», «¡casino!» → « casino »
  const senSignos = minusculas.replace(/[^\p{L}\p{N}]+/gu, ' ');

  // 5. Quitar os espazos dos extremos
  const resultado = senSignos.trim();

  return resultado;
}
