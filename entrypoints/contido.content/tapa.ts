// Tapa: cobre a páxina mentres se fai a primeira análise, para que unha
// web de xogo non se chegue a ver antes de bloqueala.
//
// É unha capa de CSS por riba de todo, coa mesma cor de fondo ca a
// páxina de bloqueo. Se a páxina parece de xogo, móstrase nela ademais
// a mensaxe «Comprobando esta web…» coa icona da extensión, para que se
// saiba quen fai esperar.
//
// Este ficheiro só fai as accións: tapar, mostrar a mensaxe e destapar.
// Cando se fai cada unha decídeo index.ts, segundo o que atope a análise.
//
// A páxina tápase, non se esconde: con display: none ou visibility:
// hidden, innerText devolvería o texto baleiro.

import { browser } from 'wxt/browser';   // dirección da icona dentro da extensión


// A tapa quítase por dúas vías, por se falla unha:
//   - normalmente quítaa index.ts, como moito aos TEMPO_TAPA_MS
//     contados desde que a páxina empezou a cargar
//   - se o script deixa de funcionar (un erro, a extensión
//     actualizada), escóndea o propio CSS aos TEMPO_SEGURIDADE_MS
//     contados desde que se puxo a tapa
// A segunda leva medio segundo de marxe para non adiantarse nunca á
// primeira. Valores iniciais: mediranse.
export const TEMPO_TAPA_MS = 3000;
const TEMPO_SEGURIDADE_MS = 3500;

// Estilo da tapa: só o fondo. Vai en html::after porque é o último que
// se pinta: cun z-index igual, queda por riba de calquera elemento da
// web. Todo leva !important para gañar ás regras da web, menos
// visibility, que a cambia a animación de seguridade (unha regra con
// !important gañaríalle).
const ESTILO_TAPA = `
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

// Os <style> da tapa e da mensaxe mentres están postos, ou null se non
let estiloTapa: HTMLStyleElement | null = null;
let estiloMensaxe: HTMLStyleElement | null = null;


/**
 * Tapa a páxina
 */
export function tapar(): void
{
  if (estiloTapa !== null)
  {
    return;
  }

  estiloTapa = engadirEstilo(ESTILO_TAPA);
}


/**
 * Mostra a mensaxe e a icona sobre a tapa
 */
export function mostrarMensaxe(): void
{
  // Só se hai tapa e a mensaxe aínda non está
  if (estiloTapa === null || estiloMensaxe !== null)
  {
    return;
  }

  estiloMensaxe = engadirEstilo(estiloDaMensaxe());
}


/**
 * Quita a tapa e a mensaxe de golpe, sen fundido, como mostran os
 * navegadores as webs
 */
export function destapar(): void
{
  if (estiloTapa !== null)
  {
    estiloTapa.remove();
    estiloTapa = null;
  }

  if (estiloMensaxe !== null)
  {
    estiloMensaxe.remove();
    estiloMensaxe = null;
  }
}


/**
 * Se a tapa está posta
 */
export function estaTapada(): boolean
{
  return estiloTapa !== null;
}


/**
 * Se a mensaxe está posta
 */
export function haiMensaxe(): boolean
{
  return estiloMensaxe !== null;
}


/**
 * Devolve o estilo da mensaxe: o texto centrado e a icona enriba, co
 * tamaño e as cores da páxina de bloqueo. A icona vai como imaxe de
 * fondo, 48 px por riba do centro. É a de 96 px mostrada a 48, para
 * que se vexa nítida en pantallas de alta densidade.
 * Constrúese ao mostrala porque a dirección da icona só se coñece co
 * navegador en marcha.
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
