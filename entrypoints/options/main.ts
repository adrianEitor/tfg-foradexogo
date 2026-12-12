// Páxina de opcións: mostra o estado da protección e garda os cambios
// da persona.
//
// A páxina só garda (datos.ts). O service worker aplica os cambios ás
// regras, e esta páxina vólvese pintar cando o almacenamento avisa de
// que algo cambiou. Así sempre mostra o que está gardado, tamén se está
// aberta en dúas pestanas.

import
{
  calcularEstado,
  proximoCambio,
  calcularPausa,
  podeCambiarEspera,
} from '@/control_acceso/estado';                    // regras do control de acceso
import
{
  lerDatos,
  gardarPausa,
  gardarEspera,
  borrarPausa,
  opcionsDePausa,
  opcionsDeEspera,
} from '@/control_acceso/datos';                     // datos gardados e opcións
import type { Opcion } from '@/control_acceso/datos';
import { textoHora } from '@/control_acceso/horas';  // horas escritas para a persona


// Un minuto, en milisegundos
const MINUTO = 60 * 1000;

// Marxe ao programar o repintado do próximo cambio, para chegar xusto
// despois da hora e non xusto antes
const MARXE_MS = 200;

// Espera actual, para a previsión da pausa. Actualízase en cada pintado.
let esperaActual = 0;

// Número do último pintado. Se mentres se len os datos empeza outro
// pintado, o anterior xa non pinta: chegaría tarde con datos vellos.
let ultimoPintado = 0;

// Temporizador do repintado no próximo cambio de estado
let temporizador: number | null = null;

// Se a persona acaba de reactivar a protección desde esta páxina, para
// lembrarlle que recargue as pestanas
let reactivadaAgora = false;


/**
 * Busca un elemento da páxina polo seu id. Se non existe, o HTML e
 * este código non coinciden: devolve un erro claro.
 */
function elemento(id: string): HTMLElement
{
  const atopado = document.getElementById(id);

  if (atopado === null)
  {
    throw new Error(`Falta o elemento #${id} en options.html`);
  }

  return atopado;
}


/**
 * Mostra ou oculta un elemento
 */
function mostrar(id: string, visible: boolean): void
{
  elemento(id).hidden = !visible;
}


/**
 * Crea un botón de opción (radio) e a súa etiqueta por cada opción,
 * dentro dun control segmentado do HTML
 *
 * @param id - id do fieldset
 * @param nome - nome común dos radios do grupo
 * @param opcions - opcións que se poden escoller (datos.ts)
 */
function crearOpcions(id: string, nome: string, opcions: Opcion[]): void
{
  const caixa = elemento(id);

  for (const opcion of opcions)
  {
    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = nome;
    radio.id = nome + '-' + opcion.duracion;
    radio.value = String(opcion.duracion);

    const etiqueta = document.createElement('label');
    etiqueta.htmlFor = radio.id;
    etiqueta.textContent = opcion.texto;

    caixa.append(radio, etiqueta);
  }
}


/**
 * Devolve os radios dun grupo
 */
function radios(nome: string): HTMLInputElement[]
{
  const lista = document.querySelectorAll<HTMLInputElement>(`input[name="${nome}"]`);

  return Array.from(lista);
}


/**
 * Devolve a duración escollida nun grupo de radios, en milisegundos, ou
 * null se non hai ningún escollido
 */
function escollido(nome: string): number | null
{
  for (const radio of radios(nome))
  {
    if (radio.checked)
    {
      return Number(radio.value);
    }
  }

  return null;
}


/**
 * Escribe na tarxeta de pausa cando empezaría e remataría unha pausa
 * pedida agora, coa duración escollida e a espera actual
 */
function pintarPrevision(): void
{
  const duracion = escollido('duracion');

  if (duracion === null)
  {
    return;
  }

  const agora = Date.now();
  const pausa = calcularPausa(esperaActual, duracion, false, agora);

  elemento('previsto-inicio').textContent = textoHora(pausa.desde, agora);
  elemento('previsto-fin').textContent = textoHora(pausa.ata, agora);
}


/**
 * Marca a espera actual no seu control e desactiva as máis curtas, que
 * xa non se poden escoller
 */
function pintarEspera(espera: number): void
{
  for (const radio of radios('espera'))
  {
    const valor = Number(radio.value);

    radio.checked = valor === espera;
    radio.disabled = !podeCambiarEspera(espera, valor);
  }
}


/**
 * Prepara o control da duración. Coa protección activa pódese escoller;
 * cunha pausa pedida ou en curso, queda bloqueado e marca a duración
 * desa pausa.
 *
 * @param activa - se a protección está activa e sen pausa pedida
 * @param gardada - duración da pausa gardada, ou null se non hai
 */
function pintarDuracion(activa: boolean, gardada: number | null): void
{
  const lista = radios('duracion');

  // Bloquear ou desbloquear, e marcar a duración da pausa gardada
  for (const radio of lista)
  {
    radio.disabled = !activa;

    if (!activa)
    {
      radio.checked = Number(radio.value) === gardada;
    }
  }

  // Ao arrancar, ou se a pausa gardada non tiña unha duración das
  // opcións, non hai ningunha marcada: marcar a primeira
  const primeira = lista[0];

  if (activa && escollido('duracion') === null && primeira !== undefined)
  {
    primeira.checked = true;
  }
}


/**
 * Le os datos e pinta a páxina enteira: a tarxeta do estado, a pausa e
 * a espera. Programa tamén o repintado para cando o estado cambie só.
 */
async function pintar(): Promise<void>
{
  // Numerar este pintado antes de esperar polos datos
  ultimoPintado = ultimoPintado + 1;
  const este = ultimoPintado;

  const datos = await lerDatos();

  // Se mentres tanto empezou outro pintado, ese xa pinta datos máis novos
  if (este !== ultimoPintado)
  {
    return;
  }

  const agora = Date.now();
  const estado = calcularEstado(datos.pausaDesde, datos.pausaAta, agora);

  // 1. Tarxeta do estado: só se ve a que corresponde
  mostrar('estado-activa', estado === 'activa');
  mostrar('estado-pedida', estado === 'pausaPedida');
  mostrar('estado-pausa', estado === 'enPausa');

  // O aviso de recargar só ten sentido coa protección xa activa
  mostrar('aviso-recarga', estado === 'activa' && reactivadaAgora);

  // 2. Sección da pausa: sempre no mesmo sitio, só cambia a segunda fila
  mostrar('pausa-nova', estado === 'activa');
  mostrar('pausa-pedida', estado === 'pausaPedida');
  mostrar('pausa-en-curso', estado === 'enPausa');

  // Horas e duración da pausa gardada. Nos estados con pausa, as dúas
  // horas existen.
  let duracionGardada: number | null = null;

  if (datos.pausaDesde !== null && datos.pausaAta !== null)
  {
    elemento('pedida-inicio').textContent = textoHora(datos.pausaDesde, agora);
    elemento('pedida-fin').textContent = textoHora(datos.pausaAta, agora);
    elemento('pausa-fin').textContent = textoHora(datos.pausaAta, agora);
    duracionGardada = datos.pausaAta - datos.pausaDesde;
  }

  pintarDuracion(estado === 'activa', duracionGardada);

  esperaActual = datos.espera;
  pintarPrevision();

  // 3. Espera
  pintarEspera(datos.espera);

  // 4. Repintar cando o estado cambie só (empeza ou acaba a pausa).
  //    O inicio da pausa non escribe nada no almacenamento, así que
  //    ningún aviso de cambio o anunciaría.
  if (temporizador !== null)
  {
    clearTimeout(temporizador);
    temporizador = null;
  }

  const cambio = proximoCambio(datos.pausaDesde, datos.pausaAta, agora);

  if (cambio !== null)
  {
    temporizador = window.setTimeout(pintar, cambio - agora + MARXE_MS);
  }
}


/**
 * Pide unha pausa coa duración escollida. Sen persona de confianza,
 * empeza cando acaba a espera.
 */
async function pedirPausa(): Promise<void>
{
  const duracion = escollido('duracion');

  if (duracion === null)
  {
    return;
  }

  // Ler os datos agora, non os do último pintado, e pedir a pausa só se
  // a protección segue activa (por exemplo, se se preme dúas veces)
  const datos = await lerDatos();
  const agora = Date.now();
  const estado = calcularEstado(datos.pausaDesde, datos.pausaAta, agora);

  if (estado !== 'activa')
  {
    return;
  }

  const pausa = calcularPausa(datos.espera, duracion, false, agora);
  await gardarPausa(pausa);
}


/**
 * Cancela a pausa pedida, antes de que empece
 */
async function cancelarPausa(): Promise<void>
{
  await borrarPausa();
}


/**
 * Remata a pausa xa. As pestanas abertas durante a pausa seguen sen
 * protección ata recargalas: lémbrase no aviso.
 */
async function reactivar(): Promise<void>
{
  reactivadaAgora = true;
  await borrarPausa();
}


/**
 * Garda a espera escollida no control. Só se pode subir: as máis curtas
 * están desactivadas e, por se acaso, compróbase cos datos gardados.
 * Subila endurece a protección, así que non se pide confirmación.
 */
async function escollerEspera(): Promise<void>
{
  const nova = escollido('espera');

  if (nova === null)
  {
    return;
  }

  // Comprobar coa espera gardada agora, non coa do último pintado (outra
  // pestana puido subila mentres tanto)
  const datos = await lerDatos();

  if (podeCambiarEspera(datos.espera, nova))
  {
    await gardarEspera(nova);
  }
  else
  {
    pintarEspera(datos.espera);
  }
}


/**
 * Mostra se as ventás de incógnito están protexidas: só o están se a
 * persona permitiu a extensión en modo incógnito
 */
async function prepararIncognito(): Promise<void>
{
  const permitido = await browser.extension.isAllowedIncognitoAccess();

  mostrar('incognito-si', permitido);
  mostrar('incognito-non', !permitido);
  mostrar('incognito-nota', !permitido);

  // Abrir os detalles da extensión, onde está o interruptor
  elemento('abrir-detalles').addEventListener('click', () =>
  {
    browser.tabs.create({ url: 'chrome://extensions/?id=' + browser.runtime.id });
  });
}


/**
 * Arranque da páxina: crea as opcións, conecta os botóns e pinta
 */
function arrancar(): void
{
  // Opcións dos controis segmentados. Cal vai marcada dino os datos, ao
  // pintar.
  crearOpcions('duracions', 'duracion', opcionsDePausa());
  crearOpcions('esperas', 'espera', opcionsDeEspera());

  prepararIncognito();

  // Botóns e controis
  elemento('pedir-pausa').addEventListener('click', pedirPausa);
  elemento('cancelar-pausa').addEventListener('click', cancelarPausa);
  elemento('reactivar').addEventListener('click', reactivar);
  elemento('duracions').addEventListener('change', pintarPrevision);
  elemento('esperas').addEventListener('change', escollerEspera);

  // Repintar cando cambian os datos gardados (desde esta páxina, outra
  // pestana ou o service worker)
  browser.storage.onChanged.addListener((cambios, zona) =>
  {
    if (zona === 'local')
    {
      pintar();
    }
  });

  // A previsión depende da hora actual: actualizala cada minuto
  window.setInterval(pintarPrevision, MINUTO);

  pintar();
}


arrancar();
