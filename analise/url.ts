// Sinais da URL da páxina, mirando o nome da web. Só din o que é a web
// (tema): o que permite facer (funcionalidade) só o di o contido.
//
// Reciben o dominio como texto, non o len da web, para poder probalas con Vitest.


// Forma dunha parte do dominio que remata en cifras despois dunha
// letra: «exemplocasino1», «exemplo-bet2»
// A ER comproba se unha cadena con letras remata en unha ou máis cifras.
const REMATA_EN_CIFRAS = /\p{L}\d+$/u;


/**
 * Devolve as partes do dominio sen a terminación:
 * «www.exemplocasino1.com» → www, exemplocasino1
 */
function partesSenTerminacion(dominio: string): string[]
{
  const minusculas = dominio.toLowerCase();
  const partes = minusculas.split('.');

  // pop quita o último elemento: a terminación (.com, .es...)
  partes.pop();

  return partes;
}


/**
 * Devolve as palabras da lista que aparecen dentro do dominio, tamén
 * pegadas a outras palabras e na terminación («exemplo.casino»)
 */
export function palabrasNoDominio(dominio: string, palabras: string[]): string[]
{
  // Os puntos quedan no texto: así non se atopan palabras partidas
  // entre dúas partes do dominio
  const minusculas = dominio.toLowerCase();

  const atopadas: string[] = [];

  for (const palabra of palabras)
  {
    if (minusculas.includes(palabra))
    {
      atopadas.push(palabra);
    }
  }

  return atopadas;
}


/**
 * Di se o dominio parece un espello: algunha parte contén unha palabra
 * da lista e remata en cifras. As webs bloqueadas abren copias así
 * (exemplocasino1, exemplocasino2...) co mesmo contido.
 */
export function eDominioEspello(dominio: string, palabras: string[]): boolean
{
  const partes = partesSenTerminacion(dominio);

  for (const parte of partes)
  {
    // Só as partes que rematan en cifras
    if (!REMATA_EN_CIFRAS.test(parte))
    {
      continue;
    }

    // E que ademais conteñen unha palabra do sector
    for (const palabra of palabras)
    {
      if (parte.includes(palabra))
      {
        return true;
      }
    }
  }

  return false;
}
