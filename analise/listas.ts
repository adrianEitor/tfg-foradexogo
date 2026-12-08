// Lectura das listas de data/contido/.
//
// Converte cada ficheiro .txt nunha lista de expresións preparada para
// comparala co texto das páxinas:
//   - descarta as liñas de comentario (empezan por #) e as baleiras
//   - quita os comentarios ao final dunha liña («rollover  # ...» → «rollover»)
//   - normaliza cada expresión («Bono sin depósito» → «bono sin deposito»)
//
// Os ficheiros impórtanse con ?raw: o seu texto queda dentro da
// extensión ao compilala, así que non hai que lelos mentres se navega.
//
// Varias listas sepáranse en fortes e débiles. Que significa cada cousa
// e canto vale explícase en analise/puntuacion.ts.
//
// Onde se busca cada lista:
//   - vocabulario (forte e débil): no texto que ve o usuario
//   - botóns (fortes e débiles): no texto dos botóns e ligazóns, tamén
//     dos ocultos
//   - nomes internos: nos atributos class e id de toda a páxina, tamén
//     dos elementos ocultos
//   - palabras do dominio: no nome da web
// Como se le cada cousa explícase en entrypoints/contido.content/extraccion.ts.

import { normalizar } from '@/analise/normalizar';                              // mesma forma ca o texto das páxinas
import textoVocabularioForte from '@/data/contido/vocabulario_forte.txt?raw';   // texto dos ficheiros, tal cal
import textoVocabularioDebil from '@/data/contido/vocabulario_debil.txt?raw';
import textoBotonsFortes from '@/data/contido/botons_fortes.txt?raw';
import textoBotonsDebiles from '@/data/contido/botons_debiles.txt?raw';
import textoNomesInternos from '@/data/contido/nomes_internos.txt?raw';
import textoPalabrasDominio from '@/data/contido/palabras_dominio.txt?raw';


/**
 * Devolve as expresións dunha lista, sen comentarios nin liñas
 * baleiras, e normalizadas igual ca o texto das páxinas
 *
 * @param texto - o contido enteiro dun ficheiro de data/contido/
 */
export function lerLista(texto: string): string[]
{
  const expresions: string[] = [];
  const linas = texto.split('\n');

  for (const lina of linas)
  {
    // Todo o que vai despois de # é un comentario, como en
    // scripts/build_rules.py. indexOf devolve -1 se non hai #.
    const posicion = lina.indexOf('#');
    let senComentario = lina;

    if (posicion !== -1)
    {
      senComentario = lina.slice(0, posicion);
    }

    // A normalización tamén quita os espazos dos extremos e o \r
    // final dos ficheiros gardados en Windows
    const expresion = normalizar(senComentario);

    // Gardar só as liñas que non quedaron baleiras
    if (expresion !== '')
    {
      expresions.push(expresion);
    }
  }

  return expresions;
}


// Listas xa preparadas, para usar na puntuación
export const VOCABULARIO_FORTE = lerLista(textoVocabularioForte);
export const VOCABULARIO_DEBIL = lerLista(textoVocabularioDebil);
export const BOTONS_FORTES = lerLista(textoBotonsFortes);
export const BOTONS_DEBILES = lerLista(textoBotonsDebiles);
export const NOMES_INTERNOS = lerLista(textoNomesInternos);
export const PALABRAS_DOMINIO = lerLista(textoPalabrasDominio);
