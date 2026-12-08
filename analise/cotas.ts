// Recoñece as cotas das apostas: números como 5.90 ou 1,85.


// Forma dunha cota. Por partes:
//   ^          o texto empeza aquí
//   \d{1,4}    de 1 a 4 cifras (1, 14, 1000)
//   [.,]       punto ou coma decimal
//   \d{2,3}    2 ou 3 cifras decimais, as que adoitan levar as cotas
//              (1.85, 1.715)
//   $          o texto remata aquí: non pode levar nada máis (%, €)
// Ollo: un número con punto de miles («2.500», co € noutro elemento)
// tamén pasa por cota. Por iso fan falta varias cotas con clic.
const FORMA_COTA = /^\d{1,4}[.,]\d{2,3}$/;

// Límites dunha cota
const COTA_MINIMA = 1.01;
const COTA_MAXIMA = 1000;

// Etiquetas que poden ir no mesmo recadro ca unha cota: os resultados
// dun partido (1, X, 2, tamén co seu nome) e as dobres oportunidades
// (1X, X2, 12). «Over» e «under» non: o número que levan ao lado é a
// liña (máis de 2.5 goles), non a cota.
const ETIQUETAS =
[
  '1', 'x', '2',
  '1x', 'x2', '12',
  'w1', 'w2', 'draw', 'empate',
];


/**
 * Di se un texto é unha cota (só o número, sen nada máis)
 */
export function eCota(texto: string): boolean
{
  // Quitar os espazos dos extremos: « 5.90 » tamén é unha cota
  const recortado = texto.trim();

  // Comprobar a forma antes de converter a número
  if (!FORMA_COTA.test(recortado))
  {
    return false;
  }

  // Number só entende o punto decimal: cambiar a coma por punto
  const conPunto = recortado.replace(',', '.');
  const valor = Number(conPunto);

  // Comprobar que está entre os límites
  if (valor < COTA_MINIMA || valor > COTA_MAXIMA)
  {
    return false;
  }

  return true;
}


/**
 * Di se un número conta como cota, mirando tamén o que ten ao lado.
 *
 * Nunha páxina, o texto vai partido en fragmentos dentro dos elementos
 * HTML. En `<li><span>1</span>2.85</li>` hai dous fragmentos de texto,
 * «1» e «2.85», e o texto enteiro do `<li>` é «12.85».
 *
 * Recibe un fragmento (texto) e o texto enteiro do seu elemento. Conta
 * se o fragmento é unha cota e o resto do elemento está baleiro ou é só
 * unha etiqueta de resultado (1, X, 2...):
 *   - `<li>1.85</li>`                     → si
 *   - `<li><span>1</span>2.85</li>`       → si (etiqueta 1)
 *   - `<span>106.27<span>%</span></span>` → non (porcentaxe)
 *   - `<span><span>€</span>8.45</span>`   → non (importe)
 *
 * @param texto - un fragmento de texto da páxina
 * @param textoDoElemento - o texto enteiro do elemento que o contén
 */
export function contaComoCota(texto: string, textoDoElemento: string): boolean
{
  // 1. O fragmento ten que ser unha cota
  if (!eCota(texto))
  {
    return false;
  }

  // 2. Quitar a cota do texto do elemento e ver que queda
  const cota = texto.trim();
  const senCota = textoDoElemento.replace(cota, '');
  const resto = senCota.trim().toLowerCase();

  // 3. Conta se non queda nada ou se só queda unha etiqueta
  if (resto === '')
  {
    return true;
  }

  return ETIQUETAS.includes(resto);
}
