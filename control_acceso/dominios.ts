// Dominios das webs permitidas: as que a persona engade nas opcións para
// que non se bloqueen.
//
// Estas funcións só traballan con texto: non consultan a rede, así que non
// comproban se a web existe.


// Empeza por un protocolo: letras ou guións e despois «://»
const EMPEZA_POR_PROTOCOLO = /^[a-z-]+:\/\//i;

// Só ten os caracteres que pode levar un dominio
const CARACTERES_DE_DOMINIO = /^[a-z0-9.-]+$/;

// Só ten cifras e puntos: é unha dirección IP
const SO_CIFRAS_E_PUNTOS = /^[0-9.]+$/;


// Motivos polos que non se acepta o que se escribiu:
//   senTerminacion → falta o final do nome (.com, .es...): escribiuse
//                    «exemplo» e non «exemplo.com»
//   nonValida      → calquera outro caso
export type ErroDominio = 'senTerminacion' | 'nonValida';

// Resultado de limpar o que se escribiu. Sempre hai un dos dous campos e o
// outro é null.
export interface DominioLimpo
{
  dominio: string | null;
  erro: ErroDominio | null;
}


/**
 * Saca o nome da web dun enderezo, ou null se non é un enderezo de
 * http ou https: «https://www.exemplo.com/xogos?a=1» → www.exemplo.com
 *
 * @param texto - o que se escribiu, sen espazos nos extremos
 */
function nomeDaWeb(texto: string): string | null
{
  // new URL() necesita o protocolo, e case ninguén o escribe
  let completo = texto;

  if (!EMPEZA_POR_PROTOCOLO.test(texto))
  {
    completo = 'https://' + texto;
  }

  // new URL() lanza un erro se o texto non é unha URL válida
  try
  {
    const enderezo = new URL(completo);

    // Só webs: fóra ftp://, chrome://...
    if (enderezo.protocol !== 'http:' && enderezo.protocol !== 'https:')
    {
      return null;
    }

    // hostname xa vén en minúsculas, sen o porto nin a ruta, e coas tiles e
    // o ñ convertidos á forma que usa o navegador (xn--...)
    return enderezo.hostname;
  }
  catch
  {
    return null;
  }
}


/**
 * Converte o que se escribiu nun dominio, ou di por que non se pode.
 *
 * Acepta un dominio ou un enderezo enteiro copiado do navegador.
 *
 * @param texto - o que se escribiu, tal cal
 */
export function limparDominio(texto: string): DominioLimpo
{
  // 1. Quedarse só co nome da web
  const nome = nomeDaWeb(texto.trim());

  if (nome === null)
  {
    return { dominio: null, erro: 'nonValida' };
  }

  // 2. Rexeitar o que new URL() acepta pero non é un dominio: comas,
  //    asteriscos, direccións IP... Un número solto tamén chega aquí como
  //    IP: new URL() converte «777» en 0.0.3.9.
  if (!CARACTERES_DE_DOMINIO.test(nome) || SO_CIFRAS_E_PUNTOS.test(nome))
  {
    return { dominio: null, erro: 'nonValida' };
  }

  // 3. Quitar o punto final: «exemplo.com.» é a mesma web
  let dominio = nome;

  if (dominio.endsWith('.'))
  {
    dominio = dominio.slice(0, -1);
  }

  // 4. Separar as partes. Sen puntos hai unha soa: falta a terminación.
  const partes = dominio.split('.');

  if (partes.length === 1)
  {
    return { dominio: null, erro: 'senTerminacion' };
  }

  // Unha parte baleira é un punto de máis: «exemplo..com», «.com»
  if (partes.includes(''))
  {
    return { dominio: null, erro: 'nonValida' };
  }

  // 5. Quitar o www: permitir unha web é permitila enteira. Se só hai dúas
  //    partes non se quita, porque quedaría só a terminación («www.com»).
  if (partes[0] === 'www' && partes.length > 2)
  {
    dominio = dominio.slice('www.'.length);
  }

  return { dominio: dominio, erro: null };
}


/**
 * Busca a web permitida que cobre un dominio: a mesma ou unha da que é
 * subdominio. Devolve null se non o cobre ningunha.
 *
 * Con «exemplo.com» permitida, «xogos.exemplo.com» queda cuberto. Ao revés
 * non: permitir un subdominio non permite a web enteira.
 *
 * @param dominio - dominio que se mira
 * @param permitidas - dominios permitidos
 */
export function permitidaQueCobre(dominio: string, permitidas: string[]): string | null
{
  for (const permitida of permitidas)
  {
    if (dominio === permitida)
    {
      return permitida;
    }

    // O punto fai falta: sen el, «outroexemplo.com» pasaría por
    // subdominio de «exemplo.com»
    if (dominio.endsWith('.' + permitida))
    {
      return permitida;
    }
  }

  return null;
}


/**
 * Di se un dominio está permitido.
 *
 * @param dominio - dominio que se mira
 * @param permitidas - dominios permitidos
 */
export function estaPermitido(dominio: string, permitidas: string[]): boolean
{
  const permitida = permitidaQueCobre(dominio, permitidas);

  return permitida !== null;
}
