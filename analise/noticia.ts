// Recoñece as páxinas que se declaran noticia.
//
// Os medios describen os seus artigos para os buscadores cuns bloques
// de datos (JSON-LD) dentro da páxina. Nas noticias, o tipo é
// NewsArticle (https://schema.org/NewsArticle). Non vale o tipo Article:
// moitas webs de afiliados póñeno en todas as súas páxinas.


// Di se algún dos bloques JSON-LD da páxina declara unha noticia
export function eNoticia(bloques: string[]): boolean
{
  for (const bloque of bloques)
  {
    // JSON.parse converte o texto en datos. Se o bloque está mal
    // escrito dá un erro, e ese bloque ignórase.
    let datos: unknown;

    try
    {
      datos = JSON.parse(bloque);
    }
    catch
    {
      continue;
    }

    if (conteNoticia(datos))
    {
      return true;
    }
  }

  return false;
}


// Busca o tipo noticia en calquera parte dos datos: pode ir no primeiro
// nivel, nunha lista (@graph) ou dentro doutros datos (mainEntity)
function conteNoticia(valor: unknown): boolean
{
  // Listas: mirar cada elemento
  if (Array.isArray(valor))
  {
    for (const elemento of valor)
    {
      if (conteNoticia(elemento))
      {
        return true;
      }
    }

    return false;
  }

  // Textos, números...: non teñen tipo
  if (typeof valor !== 'object' || valor === null)
  {
    return false;
  }

  // Obxectos: mirar o seu tipo e despois cada valor de dentro
  const obxecto = valor as Record<string, unknown>;

  if (eTipoNoticia(obxecto['@type']))
  {
    return true;
  }

  for (const dentro of Object.values(obxecto))
  {
    if (conteNoticia(dentro))
    {
      return true;
    }
  }

  return false;
}


// O tipo pode ser un texto ou unha lista de textos. Valen tamén os tipos
// de noticia máis concretos (OpinionNewsArticle...) e a forma longa
// (https://schema.org/NewsArticle): todos rematan en NewsArticle.
function eTipoNoticia(tipo: unknown): boolean
{
  if (typeof tipo === 'string')
  {
    return tipo.endsWith('NewsArticle');
  }

  if (Array.isArray(tipo))
  {
    for (const elemento of tipo)
    {
      if (typeof elemento === 'string' && elemento.endsWith('NewsArticle'))
      {
        return true;
      }
    }
  }

  return false;
}
