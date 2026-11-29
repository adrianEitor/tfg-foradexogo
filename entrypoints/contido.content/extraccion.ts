// Extracción do contido da páxina aberta: o texto, os botóns, as cotas,
// os nomes internos e os datos para buscadores.
//
// Só le a páxina, non a cambia. Próbase a man en Chrome, porque
// necesita unha páxina real (as probas de Vitest corren sen navegador).
//
// Que se le de cada cousa:
//   - o texto: só o visible (innerText), para que os menús e bloques
//     ocultos non enchan o máximo de caracteres
//   - o resto (botóns, cotas, nomes internos e datos para buscadores):
//     tamén o oculto. Os tres primeiros mostran o que a web permite
//     facer aínda que non se vexa nese momento (unha pestana pechada
//     segue tendo cotas); os datos para buscadores son ocultos sempre.
//
// Todo, salvo os datos para buscadores, lese na páxina principal e nos
// seus compartimentos (Shadow DOM), porque as buscas na páxina principal
// non entran neles.

import { normalizar } from '@/analise/normalizar';   // os botóns cóntanse xa normalizados
import { contaComoCota } from '@/analise/cotas';     // recoñecer as cotas
import { partirNome } from '@/analise/nomes';        // partir os nomes internos en palabras


// Máximo de caracteres de texto que se len de cada páxina. Valor inicial
// que abonda para a parte de arriba dunha web e evita ler páxinas
// enormes enteiras. Medirase máis adiante.
const MAXIMO_CARACTERES = 10000;

// Máximo de palabras para que un botón ou ligazón conte como botón.
// Valor provisional: axustarase ao medir.
const MAXIMO_PALABRAS_BOTON = 6;

// Elementos que contan como botón: botóns, ligazóns e os que a propia
// web marca como botón (role="button")
const SELECTOR_BOTONS = 'button, a, input[type="submit"], input[type="button"], [role="button"]';

// Titulares: as ligazóns de dentro son titulares de noticias, non botóns
const SELECTOR_TITULARES = 'h1, h2, h3, h4, h5, h6';


/**
 * Recontos de cotas: todas, e as que están nun elemento no que se fai
 * clic
 */
interface RecontoCotas
{
  total: number;
  conClic: number;
}


/**
 * Devolve os compartimentos (Shadow DOM) abertos da páxina, tamén os que
 * están dentro doutros. Algunhas webs constrúen partes da páxina así, e
 * o seu contido non aparece ao ler a páxina principal.
 */
export function buscarCompartimentos(): ShadowRoot[]
{
  const atopados: ShadowRoot[] = [];
  const pendentes: (Document | ShadowRoot)[] = [document];

  // Revisar cada raíz pendente; cada compartimento novo tamén se revisa
  while (pendentes.length > 0)
  {
    const raiz = pendentes.pop();

    if (raiz === undefined)
    {
      break;
    }

    for (const elemento of raiz.querySelectorAll('*'))
    {
      // shadowRoot só existe nos elementos cun compartimento aberto
      const compartimento = elemento.shadowRoot;

      if (compartimento !== null)
      {
        atopados.push(compartimento);
        pendentes.push(compartimento);
      }
    }
  }

  return atopados;
}


/**
 * Devolve a páxina principal e os seus compartimentos, para buscar
 * elementos en todos eles cun só bucle
 */
function raicesDaPaxina(compartimentos: ShadowRoot[]): (Document | ShadowRoot)[]
{
  const raices: (Document | ShadowRoot)[] = [document];

  for (const compartimento of compartimentos)
  {
    raices.push(compartimento);
  }

  return raices;
}


/**
 * Conta os elementos da páxina e dos seus compartimentos. Serve para
 * saber se chegou contido novo desde a última análise.
 */
export function contarElementos(compartimentos: ShadowRoot[]): number
{
  let total = document.getElementsByTagName('*').length;

  for (const compartimento of compartimentos)
  {
    const dentro = compartimento.querySelectorAll('*').length;
    total = total + dentro;
  }

  return total;
}


/**
 * Devolve o texto visible da páxina e dos seus compartimentos (Shadow
 * DOM), ata MAXIMO_CARACTERES. Só o visible, porque o texto oculto
 * (menús pechados) pode encher o máximo antes de chegar ao importante.
 * A regra é a mesma na páxina principal e nos compartimentos: só o
 * texto visible.
 *
 * Limitación: non le o texto oculto con CSS (display: none), que
 * algunhas webs usan para meter palabras só para os buscadores.
 * Ollo: a tapa non poderá usar display: none nin visibility: hidden,
 * porque entón innerText devolvería un texto baleiro.
 */
export function extraerTexto(compartimentos: ShadowRoot[]): string
{
  // Primeiro, o texto visible da páxina principal
  const partes: string[] = [];
  partes.push(document.body.innerText);

  // Despois, o texto visible de cada compartimento. Un compartimento non
  // ten innerText propio: lese o de cada elemento que contén directamente
  for (const compartimento of compartimentos)
  {
    for (const elemento of compartimento.children)
    {
      // Só os elementos que se ven. Ollo: a un elemento oculto,
      // innerText non lle devolve un texto baleiro, senón todo o seu
      // texto. Por iso primeiro mírase se ocupa sitio na pantalla
      // (getClientRects dá os rectángulos que ocupa: ningún se está oculto).
      const estaVisible = elemento.getClientRects().length > 0;

      if (elemento instanceof HTMLElement && estaVisible)
      {
        partes.push(elemento.innerText);
      }
    }
  }

  // Xuntar todo cun salto de liña, para non pegar palabras de partes distintas
  const xunto = partes.join('\n');

  // Cortar no máximo
  const recortado = xunto.slice(0, MAXIMO_CARACTERES);

  return recortado;
}


/**
 * Devolve o texto dos botóns curtos, normalizado e separado por « | ».
 * A barra impide atopar unha expresión partida entre dous botóns, e
 * non pode confundirse cunha palabra: un texto normalizado non ten signos.
 */
export function extraerBotons(compartimentos: ShadowRoot[]): string
{
  const textos: string[] = [];

  // Buscar botóns na páxina principal e en cada compartimento
  const raices = raicesDaPaxina(compartimentos);

  for (const raiz of raices)
  {
    for (const elemento of raiz.querySelectorAll(SELECTOR_BOTONS))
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
  }

  return textos.join(' | ');
}


/**
 * Devolve o texto que mostra un botón, buscándoo onde corresponda
 */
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


/**
 * Conta os fragmentos de texto da páxina que son unha cota, sós no seu
 * elemento ou cunha etiqueta de resultado (1, X, 2). Le o texto tal
 * cal, sen normalizar: a normalización convertería «1.85» en «1 85».
 * Conta tamén as cotas que non se ven nese momento, como as doutras
 * pestanas da propia web (fútbol, tenis...).
 */
export function contarCotas(compartimentos: ShadowRoot[]): RecontoCotas
{
  // Cotas da páxina principal
  const reconto = contarCotasEn(document.body);

  // Sumarlle as de cada compartimento
  for (const compartimento of compartimentos)
  {
    const dentro = contarCotasEn(compartimento);

    reconto.total = reconto.total + dentro.total;
    reconto.conClic = reconto.conClic + dentro.conClic;
  }

  return reconto;
}


/**
 * Conta as cotas dentro dunha parte da páxina (o corpo ou un
 * compartimento), percorrendo os seus fragmentos de texto en orde
 */
function contarCotasEn(raiz: Node): RecontoCotas
{
  const reconto: RecontoCotas = { total: 0, conClic: 0 };

  // Percorrer os fragmentos de texto
  const percorrido = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
  let nodo = percorrido.nextNode();

  while (nodo !== null)
  {
    // O fragmento de texto e o seu elemento pai
    const texto = nodo.textContent;
    const pai = nodo.parentElement;

    // Comparar o fragmento co texto enteiro do seu elemento (textContent:
    // todos os fragmentos de dentro xuntos, tamén os dos fillos, sen as
    // etiquetas)
    if (texto !== null && pai !== null)
    {
      const textoDoPai = pai.textContent;

      if (textoDoPai !== null && contaComoCota(texto, textoDoPai))
      {
        reconto.total = reconto.total + 1;

        // Ademais, ver se a cota está nun sitio no que se fai clic
        if (seFaiClic(pai))
        {
          reconto.conClic = reconto.conClic + 1;
        }
      }
    }

    nodo = percorrido.nextNode();
  }

  return reconto;
}


/**
 * Di se nun elemento se fai clic: está dentro dun botón ou dunha ligazón,
 * ou a web mostra a man ao pasar o rato por riba. Moitas casas de
 * apostas usan elementos normais (div) que responden ao clic, e iso non
 * se pode ver desde a extensión; o cursor si.
 */
function seFaiClic(elemento: Element): boolean
{
  // closest busca o elemento ou algún que o conteña
  if (elemento.closest(SELECTOR_BOTONS) !== null)
  {
    return true;
  }

  // getComputedStyle dá o estilo final do elemento. O cursor hérdase
  // dos elementos que o conteñen.
  const estilo = getComputedStyle(elemento);

  return estilo.cursor === 'pointer';
}


/**
 * Devolve o texto dos bloques de datos para buscadores (JSON-LD) da
 * páxina principal
 */
export function extraerDatosBuscadores(): string[]
{
  const bloques: string[] = [];

  for (const script of document.querySelectorAll('script[type="application/ld+json"]'))
  {
    const texto = script.textContent;

    if (texto !== null)
    {
      bloques.push(texto);
    }
  }

  return bloques;
}


/**
 * Devolve as palabras dos nomes internos (class e id) dos elementos da
 * páxina e dos seus compartimentos, separadas por « | » coma nos
 * botóns. Inclúe os elementos ocultos.
 */
export function extraerNomes(compartimentos: ShadowRoot[]): string
{
  const nomes: string[] = [];
  const raices = raicesDaPaxina(compartimentos);

  for (const raiz of raices)
  {
    // Só os elementos que teñen algún dos dous atributos
    for (const elemento of raiz.querySelectorAll('[class], [id]'))
    {
      // getAttribute devolve null se o elemento non ten o atributo.
      // Úsase en vez de className porque tamén vale nos debuxos (SVG).
      const clase = elemento.getAttribute('class');
      const id = elemento.getAttribute('id');

      if (clase !== null)
      {
        const palabras = partirNome(clase);
        nomes.push(palabras);
      }

      if (id !== null)
      {
        const palabras = partirNome(id);
        nomes.push(palabras);
      }
    }
  }

  return nomes.join(' | ');
}
