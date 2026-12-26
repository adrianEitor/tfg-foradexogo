// Códigos TOTP (RFC 6238) da persoa de apoio. A extensión e a app de
// autenticación do seu móbil comparten unha clave. Cada 30 segundos, as
// dúas calculan un código de 6 cifras coa clave e a hora: se o código que
// escribe a persoa coincide co da extensión, é que ten a clave.
//
// Salvo xerarClave(), que usa o xerador aleatorio do navegador, estas
// funcións só fan cálculos: a clave e a hora chegan como parámetros.


// Pasos de 30 segundos e códigos de 6 cifras: os valores que usan todas
// as apps de autenticación
const PASO_MS = 30 * 1000;
export const DIXITOS = 6;

// Bytes da clave: 160 bits, o tamaño que recomenda o RFC 4226
const BYTES_CLAVE = 20;

// Alfabeto Base32 (RFC 4648): 26 letras e as cifras do 2 ao 7
const ALFABETO_BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

// Caracteres dunha clave en Base32: cada 5 bits son un carácter,
// e 160 bits dan 32 caracteres exactos
const LONXITUDE_CLAVE = 32;

// Nome que mostra a app do móbil
const EMISOR = 'FóraDeXogo';


// Resultado de comprobar un código:
//   correcto   → vale; paso é o paso que hai que marcar como usado
//   incorrecto → non coincide (ou o código ou a clave son raros)
//   xaUsado    → coincide, pero ese paso xa se usou
export type Resultado = 'correcto' | 'incorrecto' | 'xaUsado';

export interface Verificacion
{
  resultado: Resultado;
  paso: number | null;
}


/**
 * Pasa bytes a Base32: cada 5 bits son un carácter do alfabeto.
 *
 * @param bytes - bytes que se pasan a texto
 */
export function codificarBase32(bytes: Uint8Array): string
{
  let texto = '';
  let acumulado = 0;
  let bits = 0;

  for (const byte of bytes)
  {
    // Meter o byte novo pola dereita (<< 8 despraza 8 bits á esquerda)
    acumulado = (acumulado << 8) | byte;
    bits = bits + 8;

    // Sacar grupos de 5 bits pola esquerda mentres haxa
    while (bits >= 5)
    {
      const indice = (acumulado >>> (bits - 5)) & 31;
      texto = texto + ALFABETO_BASE32[indice];
      bits = bits - 5;
    }

    // Quedarse só cos bits que faltan por usar, para que o número
    // non creza sen fin
    acumulado = acumulado & ((1 << bits) - 1);
  }

  // Bits soltos ao final: completar o último carácter con ceros
  if (bits > 0)
  {
    const indice = (acumulado << (5 - bits)) & 31;
    texto = texto + ALFABETO_BASE32[indice];
  }

  return texto;
}


/**
 * Pasa Base32 a bytes. Quen chama comproba antes o texto con
 * eClaveValida().
 *
 * @param texto - clave en Base32
 */
export function decodificarBase32(texto: string): Uint8Array<ArrayBuffer>
{
  const bytes: number[] = [];
  let acumulado = 0;
  let bits = 0;

  for (const caracter of texto)
  {
    // Meter os 5 bits do carácter pola dereita
    const valor = ALFABETO_BASE32.indexOf(caracter);
    acumulado = (acumulado << 5) | valor;
    bits = bits + 5;

    // Sacar un byte cando haxa 8 bits
    if (bits >= 8)
    {
      const byte = (acumulado >>> (bits - 8)) & 255;
      bytes.push(byte);
      bits = bits - 8;
      acumulado = acumulado & ((1 << bits) - 1);
    }
  }

  const resultado = new Uint8Array(bytes);

  return resultado;
}


/**
 * Comproba que un texto é unha clave das que xera xerarClave():
 * 32 caracteres do alfabeto Base32.
 *
 * @param clave - texto que se comproba
 */
export function eClaveValida(clave: string): boolean
{
  if (clave.length !== LONXITUDE_CLAVE)
  {
    return false;
  }

  for (const caracter of clave)
  {
    if (!ALFABETO_BASE32.includes(caracter))
    {
      return false;
    }
  }

  return true;
}


/**
 * Xera unha clave nova: 20 bytes aleatorios, en Base32.
 */
export function xerarClave(): string
{
  // getRandomValues enche os bytes co xerador seguro do navegador,
  // o axeitado para claves (Math.random non o é)
  const bytes = new Uint8Array(BYTES_CLAVE);
  crypto.getRandomValues(bytes);

  const clave = codificarBase32(bytes);

  return clave;
}


/**
 * Calcula o paso dunha hora: cantos tramos de 30 segundos pasaron desde
 * 1970. É o contador do TOTP: sobe un cada medio minuto.
 *
 * @param instante - hora en milisegundos
 */
export function pasoDe(instante: number): number
{
  const paso = Math.floor(instante / PASO_MS);

  return paso;
}


/**
 * Calcula o código de 6 cifras dunha clave nun paso (HOTP, RFC 4226,
 * que o TOTP usa co paso como contador).
 *
 * @param clave - clave válida en Base32
 * @param paso - paso de 30 segundos
 */
export async function xerarCodigo(clave: string, paso: number): Promise<string>
{
  // 1. Preparar a clave para HMAC-SHA1 cos bytes da clave
  const bytesClave = decodificarBase32(clave);
  const algoritmo =
  {
    name: 'HMAC',
    hash: 'SHA-1',
  };
  const claveHmac = await crypto.subtle.importKey('raw', bytesClave, algoritmo, false, ['sign']);

  // 2. Escribir o paso en 8 bytes, o máis significativo primeiro.
  //    BigInt é un enteiro sen límite de tamaño: o que pide setBigUint64.
  const contador = new ArrayBuffer(8);
  const vistaContador = new DataView(contador);
  vistaContador.setBigUint64(0, BigInt(paso));

  // 3. Firmar o contador coa clave: 20 bytes de resultado
  const firma = await crypto.subtle.sign('HMAC', claveHmac, contador);
  const vistaFirma = new DataView(firma);

  // 4. Truncado dinámico: os 4 bits máis baixos do último byte din desde
  //    onde coller 4 bytes. & 0x7fffffff quita o primeiro bit para que o
  //    número sexa sempre positivo.
  const desde = vistaFirma.getUint8(19) & 15;
  const numero = vistaFirma.getUint32(desde) & 0x7fffffff;

  // 5. Quedarse coas 6 últimas cifras, con ceros á esquerda
  const modulo = 10 ** DIXITOS;
  const cifras = numero % modulo;
  const codigo = String(cifras).padStart(DIXITOS, '0');

  return codigo;
}


/**
 * Di se un código está ben escrito: 6 cifras, sen contar os espazos.
 * Algunhas apps mostran o código como «123 456».
 *
 * @param codigo - código que se escribiu
 */
export function eCodigoBenEscrito(codigo: string): boolean
{
  const limpo = codigo.replace(/\s/g, '');
  const formato = new RegExp('^[0-9]{' + DIXITOS + '}$');

  return formato.test(limpo);
}


/**
 * Comproba un código. Acepta o paso actual, o anterior e o seguinte,
 * porque o reloxo do móbil pode ir algo desfasado, pero nunca un paso
 * xa usado: cada código vale unha soa vez.
 *
 * Ante unha clave rara, ningún código vale.
 *
 * @param clave - clave gardada
 * @param codigo - código que escribiu a persoa
 * @param ultimoPaso - último paso usado, ou null se aínda non se usou ningún
 * @param agora - hora actual
 */
export async function verificarCodigo(clave: string, codigo: string, ultimoPaso: number | null, agora: number): Promise<Verificacion>
{
  // Comprobar a clave e que o código son 6 cifras antes de calcular nada
  if (!eClaveValida(clave) || !eCodigoBenEscrito(codigo))
  {
    return { resultado: 'incorrecto', paso: null };
  }

  // Quitar os espazos: algunhas apps mostran o código como «123 456»
  const limpo = codigo.replace(/\s/g, '');

  // Probar o paso anterior, o actual e o seguinte
  const actual = pasoDe(agora);
  let xaUsado = false;

  for (let desvio = -1; desvio <= 1; desvio = desvio + 1)
  {
    const paso = actual + desvio;
    const esperado = await xerarCodigo(clave, paso);

    if (esperado !== limpo)
    {
      continue;
    }

    // Coincide, pero un paso igual ou anterior ao último usado
    // sería repetir un código
    if (ultimoPaso !== null && paso <= ultimoPaso)
    {
      xaUsado = true;
      continue;
    }

    return { resultado: 'correcto', paso: paso };
  }

  // Ningún paso novo coincide
  if (xaUsado)
  {
    return { resultado: 'xaUsado', paso: null };
  }

  return { resultado: 'incorrecto', paso: null };
}


/**
 * Crea o enderezo otpauth:// que leva o código QR. A app do móbil
 * le nel a clave e o nome da entrada, aínda que algunhas non o mostran.
 *
 * Formato: otpauth://totp/EMISOR:NOME?secret=CLAVE&issuer=EMISOR, ou
 * sen «:NOME» se non hai nome (os demais parámetros quedan cos valores
 * por defecto: SHA-1, 6 cifras e 30 segundos)
 *
 * @param clave - clave en Base32
 * @param nome - nome da entrada que se escribiu, ou baleiro se non hai
 */
export function enderezoOtpauth(clave: string, nome: string): string
{
  // encodeURIComponent codifica a tilde de «Fóra» (ó → %C3%B3)
  const emisor = encodeURIComponent(EMISOR);

  // O nome, sen dous puntos nin espazos nos extremos: o formato usa os
  // dous puntos para separar o emisor do nome
  const nomeLimpo = nome.replaceAll(':', '').trim();

  // Nome da entrada: só o emisor, ou o emisor e o nome escrito. Este
  // tamén se codifica: pode levar espazos e tiles.
  let etiqueta = emisor;

  if (nomeLimpo !== '')
  {
    etiqueta = emisor + ':' + encodeURIComponent(nomeLimpo);
  }

  const enderezo = 'otpauth://totp/' + etiqueta + '?secret=' + clave + '&issuer=' + emisor;

  return enderezo;
}
