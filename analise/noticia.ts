// Recoñece as páxinas que se declaran como noticia ou como medio de
// comunicación.
//
// Os medios describen as súas páxinas para os buscadores cuns bloques
// de datos (JSON-LD). Nos artigos, o tipo é NewsArticle
// (https://schema.org/NewsArticle). As portadas non son artigos: nelas
// o medio declárase NewsMediaOrganization
// (https://schema.org/NewsMediaOrganization). Non vale o tipo Article:
// moitas webs de afiliados póñeno en todas as súas páxinas.


// Tipos que contan. Valen tamén os máis concretos (OpinionNewsArticle...)
// e a forma longa (https://schema.org/NewsArticle): todos rematan igual.
const TIPOS_DE_MEDIO = ['NewsArticle', 'NewsMediaOrganization'];


/**
 * Di se o texto remata nalgún dos tipos de TIPOS_DE_MEDIO
 */
function remataEnTipoDeMedio(texto: string): boolean
{
  for (const final of TIPOS_DE_MEDIO)
  {
    if (texto.endsWith(final))
    {
      return true;
    }
  }

  return false;
}


/**
 * Di se un tipo é de noticia ou de medio. Pode ser un texto ou unha
 * lista de textos; nunha lista abonda con que o sexa un deles.
 *
 * @param tipo - o valor do campo `@type`
 */
function eTipoNoticia(tipo: unknown): boolean
{
  if (typeof tipo === 'string')
  {
    return remataEnTipoDeMedio(tipo);
  }

  if (Array.isArray(tipo))
  {
    for (const elemento of tipo)
    {
      if (typeof elemento === 'string' && remataEnTipoDeMedio(elemento))
      {
        return true;
      }
    }
  }

  return false;
}


/**
 * Busca o tipo noticia en calquera parte dos datos: pode ir no primeiro
 * nivel, nunha lista (`@graph`) ou dentro doutros datos (`mainEntity`)
 *
 * @param valor - datos xa convertidos con JSON.parse: un obxecto, unha
 *   lista, un texto, un número...
 */
function haiNoticiaDentro(valor: unknown): boolean
{
  // Listas: mirar cada elemento
  if (Array.isArray(valor))
  {
    for (const elemento of valor)
    {
      if (haiNoticiaDentro(elemento))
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
    if (haiNoticiaDentro(dentro))
    {
      return true;
    }
  }

  return false;
}


/**
 * Di se algún dos bloques JSON-LD da páxina declara unha noticia ou un
 * medio de comunicación
 *
 * @param bloques - o texto de cada bloque JSON-LD, sen converter
 */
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

    if (haiNoticiaDentro(datos))
    {
      return true;
    }
  }

  return false;
}
