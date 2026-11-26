// Señais da URL da páxina: o nome da web e os parámetros que leva.
//
// Reciben o dominio ou os parámetros como texto, para poder probalas
// sen navegador.

import { normalizar } from '@/analise/normalizar';   // mesma forma ca as listas


// Forma dunha parte do dominio que remata en cifras despois dunha
// letra: «exemplocasino1», «exemplo-bet2»
const REMATA_EN_CIFRAS = /\p{L}\d+$/u;


// Devolve as partes do dominio sen a terminación:
// «www.exemplocasino1.com» → www, exemplocasino1
function partesSenTerminacion(dominio: string): string[]
{
  const minusculas = dominio.toLowerCase();
  const partes = minusculas.split('.');

  // pop quita o último elemento: a terminación (.com, .es...)
  partes.pop();

  return partes;
}


// Devolve as palabras da lista que aparecen dentro do dominio, tamén
// pegadas a outras palabras
export function palabrasNoDominio(dominio: string, palabras: string[]): string[]
{
  // Xuntar as partes co punto, para non atopar palabras partidas entre
  // dúas partes
  const partes = partesSenTerminacion(dominio);
  const senTerminacion = partes.join('.');

  const atopadas: string[] = [];

  for (const palabra of palabras)
  {
    if (senTerminacion.includes(palabra))
    {
      atopadas.push(palabra);
    }
  }

  return atopadas;
}


// Di se o dominio parece un espello: algunha parte contén unha palabra
// da lista e remata en cifras. As webs bloqueadas abren copias así
// (exemplocasino1, exemplocasino2...) co mesmo contido.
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


// Devolve os parámetros de afiliado da lista que leva a URL. Os nomes
// compáranse normalizados, coma as listas: «aff_clickId» → «aff clickid».
export function parametrosDeAfiliado(busca: string, parametros: string[]): string[]
{
  // URLSearchParams le a parte da URL que vai despois de «?»
  const lidos = new URLSearchParams(busca);
  const nomes: string[] = [];

  for (const nome of lidos.keys())
  {
    const normalizado = normalizar(nome);
    nomes.push(normalizado);
  }

  // Quedarse cos que están na lista
  const atopados: string[] = [];

  for (const parametro of parametros)
  {
    if (nomes.includes(parametro))
    {
      atopados.push(parametro);
    }
  }

  return atopados;
}
