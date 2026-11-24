// Extracción do contido da páxina aberta: o texto e os botóns.
//
// Só le a páxina, non a cambia. Próbase a man en Chrome, porque
// necesita unha páxina real (as probas de Vitest corren sen navegador).

import { normalizar } from '@/analise/normalizar';   // os botóns cóntanse xa normalizados


// Máximo de caracteres de texto que se len de cada páxina. Valor inicial
// sen fonte: abonda para a parte de arriba dunha web e evita ler páxinas
// enormes enteiras. Medirase máis adiante.
const MAXIMO_CARACTERES = 10000;

// Máximo de palabras para que un botón ou ligazón conte como botón.
// Valor provisional: recolle botóns longos como «Regístrate y consigue
// tu bono gratis» (6 palabras). Axustarase ao medir.
const MAXIMO_PALABRAS_BOTON = 6;

// Elementos que contan como botón: botóns, ligazóns e os que a propia
// web marca como botón (role="button")
const SELECTOR_BOTONS = 'button, a, input[type="submit"], input[type="button"], [role="button"]';

// Titulares: as ligazóns de dentro son titulares de noticias, non botóns
const SELECTOR_TITULARES = 'h1, h2, h3, h4, h5, h6';


// Devolve o texto visible da páxina, ata MAXIMO_CARACTERES.
//
// innerText dá o texto tal como se ve: sen código (script), sen estilos
// (style) e sen o que está oculto (menús pechados, xanelas que non se
// mostran). Lese só o visible porque o texto oculto pode encher o
// máximo antes de chegar ao importante: nunha web de afiliados, os
// menús ocultos ocupaban os primeiros caracteres e a oferta quedaba fóra.
//
// Limitación: non ve o texto de xogo escondido a propósito para os
// buscadores.
//
// Ollo: por iso a tapa non poderá ocultar a páxina con display: none
// nin visibility: hidden; se o fixese, innerText devolvería un texto
// baleiro.
export function extraerTexto(): string
{
  const visible = document.body.innerText;

  // Cortar no máximo
  const recortado = visible.slice(0, MAXIMO_CARACTERES);

  return recortado;
}


// Devolve o texto dos botóns curtos, normalizado e separado por « | ».
// A barra impide atopar unha expresión partida entre dous botóns, e
// non pode confundirse cunha palabra: un texto normalizado non ten signos.
export function extraerBotons(): string
{
  const textos: string[] = [];
  const elementos = document.querySelectorAll(SELECTOR_BOTONS);

  for (const elemento of elementos)
  {
    // closest busca o elemento ou algún que o conteña: se hai un
    // titular arredor, é unha noticia enlazada e non conta
    const titular = elemento.closest(SELECTOR_TITULARES);

    if (titular !== null)
    {
      continue;
    }

    // Contar as palabras do texto xa normalizado (separadas por un espazo)
    const texto = textoDoBoton(elemento);
    const normalizado = normalizar(texto);
    const palabras = normalizado.split(' ');

    // Gardar só os botóns con texto e sen pasar do máximo de palabras
    if (normalizado !== '' && palabras.length <= MAXIMO_PALABRAS_BOTON)
    {
      textos.push(normalizado);
    }
  }

  return textos.join(' | ');
}


// Devolve o texto que mostra un botón, buscándoo onde corresponda
function textoDoBoton(elemento: Element): string
{
  // Os botóns de formulario (input) levan o texto en value
  if (elemento instanceof HTMLInputElement)
  {
    return elemento.value;
  }

  // O resto, dentro do propio elemento
  const contido = elemento.textContent;

  if (contido !== null && contido.trim() !== '')
  {
    return contido;
  }

  // Botóns que só teñen unha icona: a web describe o que fan en
  // aria-label (o texto que len os lectores de pantalla)
  const descricion = elemento.getAttribute('aria-label');

  if (descricion !== null)
  {
    return descricion;
  }

  return '';
}
