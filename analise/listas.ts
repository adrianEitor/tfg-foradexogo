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
// Varias listas sepáranse en fortes e débiles, co mesmo significado en
// todas (vocabulario, botóns, dominio):
//   - forte: case só aparece nas webs que ofrecen xogo
//   - débil: tamén aparece noutras webs (noticias sobre o xogo, bancos,
//     tendas...), así que suma menos
// O eixe (tema ou funcionalidade) di que se mira; a forza, canto se pode
// fiar dunha señal.

import { normalizar } from '@/analise/normalizar';                              // mesma forma ca o texto das páxinas
import textoVocabularioForte from '@/data/contido/vocabulario_forte.txt?raw';   // texto dos ficheiros, tal cal
import textoVocabularioDebil from '@/data/contido/vocabulario_debil.txt?raw';
import textoBotonsFortes from '@/data/contido/botons_fortes.txt?raw';
import textoBotonsDebiles from '@/data/contido/botons_debiles.txt?raw';
import textoNomesInternos from '@/data/contido/nomes_internos.txt?raw';
import textoPalabrasDominio from '@/data/contido/palabras_dominio.txt?raw';


// Devolve as expresións dunha lista, sen comentarios nin liñas
// baleiras, e normalizadas igual ca o texto das páxinas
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
