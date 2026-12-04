// Overlay: cobre a páxina mentres se fai a primeira análise, para que
// unha web de xogo non se chegue a ver antes de bloqueala.
//
// É unha capa de CSS por riba de todo, coa mesma cor de fondo ca a
// páxina de bloqueo. Se a páxina parece de xogo, móstrase nela ademais
// a mensaxe «Comprobando esta web…» coa icona da extensión, para que se
// saiba quen fai esperar.
// O CSS vai como texto dentro dun <style>, non nun ficheiro .css.
//
// Este ficheiro só fai as accións: mostrar o overlay, engadirlle a
// mensaxe e retiralo.
// Cando se fai cada unha decídeo index.ts, segundo o que atope a análise.
//
// A páxina cóbrese, non se esconde: a análise le o texto tal e como se
// mostra (innerText), e para iso a páxina ten que seguir pintada debaixo.
// Se se escondese a páxina, innerText fallaría: con visibility: hidden
// devolve un texto baleiro, e con display: none, todo o texto, tamén o
// oculto.

import { browser } from 'wxt/browser';   // dirección da icona dentro da extensión


// O overlay quítase por dúas vías, por se falla unha:
//   - normalmente quítao index.ts, como moito aos TEMPO_OVERLAY_MS
//     contados desde que a páxina empezou a cargar
//   - se o script deixa de funcionar (un erro, a extensión
//     actualizada), escóndeo o propio CSS aos TEMPO_SEGURIDADE_MS
//     contados desde que se puxo o overlay
// A segunda leva medio segundo de marxe para non adiantarse nunca á
// primeira. Valores iniciais: mediranse.
export const TEMPO_OVERLAY_MS = 3000;

// Non depende de JavaScript
const TEMPO_SEGURIDADE_MS = 3500;

// Estilo do overlay sen a mensaxe: unha caixa baleira, da cor de fondo
// da páxina de bloqueo, que cobre a ventá. A mensaxe engádese despois
// noutro <style> sobre o mesmo html::after (estiloDaMensaxe).
// Vai en html::after porque é o último que se pinta: cun z-index igual,
// queda por riba de calquera elemento da web. Todo leva !important para
// gañar ás regras da web, menos visibility, que a cambia a animación de
// seguridade para esconder o overlay (non a páxina): unha regra con
// !important gañaríalle.
const ESTILO_OVERLAY = `
html::after
{
  content: '' !important;
  position: fixed !important;
  inset: 0 !important;
  z-index: 2147483647 !important;
  background-color: #ffffff !important;
  animation: foradexogo-seguridade 0s ${TEMPO_SEGURIDADE_MS}ms forwards !important;
}

@media (prefers-color-scheme: dark)
{
  html::after
  {
    background-color: #1c1c1e !important;
  }
}

@keyframes foradexogo-seguridade
{
  to
  {
    visibility: hidden;
  }
}
`;

// Os <style> do overlay e da mensaxe mentres están postos, ou null se non
let estiloOverlay: HTMLStyleElement | null = null;
let estiloMensaxe: HTMLStyleElement | null = null;


/**
 * Crea un <style> co CSS dado e méteo en <html>, porque ao empezar a
 * cargar aínda non hai <head>
 */
function engadirEstilo(css: string): HTMLStyleElement
{
  const estilo = document.createElement('style');
  estilo.textContent = css;
  document.documentElement.append(estilo);

  return estilo;
}


/**
 * Cobre a páxina co overlay
 */
export function mostrarOverlay(): void
{
  if (estiloOverlay !== null)
  {
    return;
  }

  estiloOverlay = engadirEstilo(ESTILO_OVERLAY);
}


/**
 * Devolve o estilo da mensaxe: o texto centrado e a icona enriba, co
 * tamaño e as cores da páxina de bloqueo. A icona vai como imaxe de
 * fondo, 48 px por riba do centro. É a de 96 px mostrada a 48, para
 * que se vexa nítida en pantallas de alta densidade.
 * Constrúese ao mostrala porque a dirección da icona só se coñece co
 * navegador en marcha.
 * Todo vai en CSS, sen elementos na páxina: así nin a análise le a
 * mensaxe nin o observador ve nada novo.
 */
function estiloDaMensaxe(): string
{
  const icona = browser.runtime.getURL('/icon/96.png');

  return `
html::after
{
  content: 'Comprobando esta web…' !important;
  display: flex !important;
  align-items: center !important;
  justify-content: center !important;
  color: #6e6e73 !important;
  font: 16px/1.5 system-ui, sans-serif !important;
  background-image: url("${icona}") !important;
  background-size: 48px 48px !important;
  background-repeat: no-repeat !important;
  background-position: center calc(50% - 48px) !important;
}

@media (prefers-color-scheme: dark)
{
  html::after
  {
    color: #a1a1a6 !important;
  }
}
`;
}


/**
 * Mostra a mensaxe e a icona sobre o overlay
 */
export function mostrarMensaxe(): void
{
  // Só se hai overlay e a mensaxe aínda non está
  if (estiloOverlay === null || estiloMensaxe !== null)
  {
    return;
  }

  estiloMensaxe = engadirEstilo(estiloDaMensaxe());
}


/**
 * Quita o overlay e a mensaxe de golpe, sen fundido, como mostran os
 * navegadores as webs
 */
export function retirarOverlay(): void
{
  if (estiloOverlay !== null)
  {
    estiloOverlay.remove();
    estiloOverlay = null;
  }

  if (estiloMensaxe !== null)
  {
    estiloMensaxe.remove();
    estiloMensaxe = null;
  }
}


/**
 * Se o overlay está posto
 */
export function haiOverlay(): boolean
{
  return estiloOverlay !== null;
}


/**
 * Se a mensaxe está posta
 */
export function haiMensaxe(): boolean
{
  return estiloMensaxe !== null;
}
