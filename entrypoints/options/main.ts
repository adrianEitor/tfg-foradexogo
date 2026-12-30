// Páxina de opcións: mostra o estado da protección e garda os cambios
// da persona. A sección da persoa de apoio está en persoa.ts, e a dos
// axustes do bloqueo, en proteccion.ts.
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
import type { Estado } from '@/control_acceso/estado';
import { axustesPorDefecto, protexeMenos } from '@/control_acceso/axustes';  // axustes do bloqueo
import
{
  lerDatos,
  lerPersoa,
  gardarPausa,
  gardarEspera,
  borrarPausa,
  opcionsDePausa,
  opcionsDeEspera,
} from '@/control_acceso/datos';                     // datos gardados e opcións
import type { Opcion } from '@/control_acceso/datos';
import { textoHora, textoData } from '@/control_acceso/horas';  // horas e datas escritas para a persona
import { lerRexistro, sumarPausa } from '@/control_acceso/rexistro';  // totais de bloqueos e pausas
import
{
  elemento,
  mostrar,
  radios,
  escollido,
  unhaCadaVez,
} from './elementos';                                // buscar e cambiar elementos da páxina
import { pintarPersoa, prepararPersoa } from './persoa';  // sección da persoa de apoio
import { pintarProteccion, prepararProteccion } from './proteccion';  // axustes do bloqueo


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
 * Escribe na tarxeta de pausa cando empezaría e remataría unha pausa
 * pedida agora, coa duración escollida: coa espera actual (sen persoa)
 * ou xa (co código da persoa)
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
  const pausaConCodigo = calcularPausa(esperaActual, duracion, true, agora);

  elemento('previsto-inicio').textContent = textoHora(pausa.desde, agora);
  elemento('previsto-fin').textContent = textoHora(pausa.ata, agora);
  elemento('previsto-fin-codigo').textContent = textoHora(pausaConCodigo.ata, agora);
}


/**
 * Marca a espera actual no seu control e desactiva as que non se poden
 * escoller agora: as máis curtas, se non hai unha pausa en curso
 *
 * @param espera - espera gardada
 * @param estado - estado da protección
 */
function pintarEspera(espera: number, estado: Estado): void
{
  for (const radio of radios('espera'))
  {
    const valor = Number(radio.value);

    radio.checked = valor === espera;
    radio.disabled = !podeCambiarEspera(espera, valor, estado);
  }
}


/**
 * Prepara o control da duración. Coa protección activa pódese escoller,
 * salvo se non se pode pausar (clave non válida); cunha pausa pedida ou
 * en curso, queda bloqueado e marca a duración desa pausa.
 *
 * @param activa - se a protección está activa e sen pausa pedida
 * @param podeEscoller - se se pode escoller agora
 * @param gardada - duración da pausa gardada, ou null se non hai
 */
function pintarDuracion(activa: boolean, podeEscoller: boolean, gardada: number | null): void
{
  const lista = radios('duracion');

  // Bloquear ou desbloquear, e marcar a duración da pausa gardada
  for (const radio of lista)
  {
    radio.disabled = !podeEscoller;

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
 * Le os datos e pinta a páxina enteira: a tarxeta do estado, a pausa, a
 * espera, a persoa de apoio, os axustes do bloqueo e o rexistro. Programa
 * tamén o repintado para cando o estado cambie só.
 */
async function pintar(): Promise<void>
{
  // Numerar este pintado antes de esperar polos datos
  ultimoPintado = ultimoPintado + 1;
  const este = ultimoPintado;

  const datos = await lerDatos();
  const persoa = await lerPersoa();
  const rexistro = await lerRexistro();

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

  // Aviso se os axustes protexen menos ca os que veñen ao instalar. En
  // pausa non fai falta: non se bloquea nada.
  const conExcepcions = protexeMenos(axustesPorDefecto(), datos.axustes);

  mostrar('excepcions-activa', conExcepcions);
  mostrar('excepcions-pedida', conExcepcions);

  // Se hai persoa de apoio, e se a súa clave non é válida: entón o
  // aviso vai na tarxeta e non se pode pausar
  const conPersoa = persoa.estadoClave !== 'ningunha';
  const claveInvalida = persoa.estadoClave === 'invalida';

  mostrar('aviso-clave', claveInvalida);

  // 2. Sección da pausa: sempre no mesmo sitio, só cambia a segunda fila.
  //    Coa protección activa: pedila (sen persoa) ou pausar co código
  //    (con persoa). Coa clave non válida, ningunha das dúas.
  mostrar('pausa-nova', estado === 'activa' && !conPersoa);
  mostrar('pausa-con-codigo', estado === 'activa' && persoa.estadoClave === 'valida');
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

  pintarDuracion(estado === 'activa', estado === 'activa' && !claveInvalida, duracionGardada);

  esperaActual = datos.espera;
  pintarPrevision();

  // 3. Espera: só sen persoa, que é cando se usa
  mostrar('seccion-espera', !conPersoa);
  pintarEspera(datos.espera, estado);

  // 4. Persoa de apoio
  pintarPersoa(persoa, estado, datos.espera, agora);

  // 5. Axustes do bloqueo
  pintarProteccion(datos.axustes, estado);

  // 6. Rexistro
  elemento('total-bloqueos').textContent = String(rexistro.bloqueos);
  elemento('total-pausas').textContent = String(rexistro.pausas);
  elemento('rexistro-desde').textContent = textoData(rexistro.desde);

  // 7. Repintar cando o estado cambie só (empeza ou acaba a pausa).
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
 * Pide unha pausa coa duración escollida. É a pausa sen persoa de
 * apoio: empeza cando acaba a espera.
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

  // Se noutra pestana se engadiu unha persoa, a pausa xa só se pode
  // pedir co seu código
  const persoa = await lerPersoa();

  if (persoa.estadoClave !== 'ningunha')
  {
    return;
  }

  const pausa = calcularPausa(datos.espera, duracion, false, agora);
  await gardarPausa(pausa);
  await sumarPausa();
}


/**
 * Cancela a pausa pedida, antes de que empece
 */
async function cancelarPausa(): Promise<void>
{
  await borrarPausa();
}


/**
 * Remata a pausa xa.
 */
async function reactivar(): Promise<void>
{
  await borrarPausa();
}


/**
 * Garda a espera escollida no control, se se pode cambiar agora. Se non se
 * pode, a pausa rematou ou outra pestana cambiou a espera desde o último
 * pintado: repíntase a páxina, que xa o mostra.
 */
async function escollerEspera(): Promise<void>
{
  const nova = escollido('espera');

  if (nova === null)
  {
    return;
  }

  // Comprobar cos datos gardados agora, non cos do último pintado
  const datos = await lerDatos();
  const estado = calcularEstado(datos.pausaDesde, datos.pausaAta, Date.now());

  if (!podeCambiarEspera(datos.espera, nova, estado))
  {
    await pintar();
    return;
  }

  await gardarEspera(nova);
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
  prepararPersoa(pintar);
  prepararProteccion(pintar);

  // Botóns e controis
  elemento('pedir-pausa').addEventListener('click', () =>
  {
    unhaCadaVez(pedirPausa);
  });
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
