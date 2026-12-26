// Persoa de apoio na páxina de opcións: engadila co código QR, quitala
// co seu código e pausar co seu código, co límite de intentos.
//
// Como no resto da páxina, aquí só se garda (datos.ts): ao cambiar os
// datos, main.ts volve pintar a páxina enteira e chama a pintarPersoa().

import { generate } from 'lean-qr';                       // crear o código QR
import { toSvg } from 'lean-qr/extras/svg';               // debuxalo como SVG
import
{
  xerarClave,
  verificarCodigo,
  enderezoOtpauth,
  eCodigoBenEscrito,
  DIXITOS,
} from '@/control_acceso/totp';                          // códigos da persoa
import { calcularEstado, calcularPausa } from '@/control_acceso/estado';  // regras do estado
import type { Estado } from '@/control_acceso/estado';
import { estaBloqueado, anotarFallo } from '@/control_acceso/intentos';  // límite de intentos
import
{
  lerDatos,
  lerPersoa,
  gardarPersoa,
  gardarPausaConCodigo,
  gardarIntentos,
  borrarPersoa,
  borrarPausa,
  duracionDoBloqueo,
  opcionsDeEspera,
} from '@/control_acceso/datos';                          // datos gardados
import type { Persoa } from '@/control_acceso/datos';
import { textoHora } from '@/control_acceso/horas';       // horas escritas para a persona
import
{
  elemento,
  campo,
  mostrar,
  escollido,
} from './elementos';                                     // buscar e cambiar elementos da páxina


// Vista aberta dentro da sección:
//   ningunha → a que corresponde aos datos (sen persoa ou con persoa)
//   alta     → engadir unha persoa
//   quitar   → quitar a persoa
type Vista = 'ningunha' | 'alta' | 'quitar';

// Marxe ao programar o repintado do fin do bloqueo, para chegar xusto
// despois da hora e non xusto antes
const MARXE_MS = 200;

// Cifras do primeiro grupo ao mostrar un código («123 456»)
const PRIMEIRO_GRUPO = 3;

// Mensaxes dos códigos
const ERRO_FORMATO = 'O código introducido ten que ter 6 cifras.';
const ERRO_ALTA = 'Código incorrecto. Comproba que é a entrada que acabas de escanear e que a hora do ordenador e do móbil están ben.';
const ERRO_INCORRECTO = 'Código incorrecto.';
const ERRO_XA_USADO = 'Ese código xa se usou. Fai falta outro.';

// Vista aberta agora
let vista: Vista = 'ningunha';

// Clave nova mentres se engade unha persoa. Só está en memoria: gárdase
// cando a persoa confirma o primeiro código.
let claveNova: string | null = null;

// Función de main.ts que le os datos e pinta a páxina enteira
let repintar: () => void = () => {};

// Temporizador do repintado cando acaba o bloqueo por intentos
let temporizadorBloqueo: number | null = null;

// Se se está a mostrar a mensaxe do bloqueo, para borrala cando acabe
let mostrandoBloqueo = false;

// Se se está a comprobar un código: mentres tanto ignóranse os demais
// envíos, para non comprobar nin gardar dous á vez
let comprobando = false;

// Último código incorrecto desta pestana, sen espazos. Repetilo seguido
// (un dobre clic, ou volver premer sen cambialo) non achega nada para
// adiviñar o bo, así que non conta como outro fallo.
let ultimoCodigoMal: string | null = null;


/**
 * Mostra unha mensaxe de erro debaixo dun campo
 *
 * @param id - id do parágrafo do erro
 * @param texto - mensaxe
 */
function mostrarErro(id: string, texto: string): void
{
  elemento(id).textContent = texto;
  mostrar(id, true);
}


/**
 * Oculta e baleira unha mensaxe de erro
 */
function ocultarErro(id: string): void
{
  elemento(id).textContent = '';
  mostrar(id, false);
}


/**
 * Activa ou desactiva un campo ou un botón
 */
function desactivar(id: string, desactivado: boolean): void
{
  elemento(id).toggleAttribute('disabled', desactivado);
}


/**
 * Escribe a clave en grupos de 4 caracteres, para copiala á man
 */
function clavePorGrupos(clave: string): string
{
  let texto = '';

  for (let i = 0; i < clave.length; i = i + 4)
  {
    if (i > 0)
    {
      texto = texto + ' ';
    }

    texto = texto + clave.slice(i, i + 4);
  }

  return texto;
}


/**
 * Devolve o texto dunha espera («1 hora»), para dicir a que espera se
 * volve ao quitar a persoa
 */
function textoEspera(espera: number): string
{
  for (const opcion of opcionsDeEspera())
  {
    if (opcion.duracion === espera)
    {
      return opcion.texto;
    }
  }

  // lerDatos() só devolve esperas das opcións: non se chega aquí
  return '';
}


/**
 * Debuxa o código QR coa clave nova e o nome da entrada escrito agora
 */
function debuxarQr(): void
{
  if (claveNova === null)
  {
    return;
  }

  const enderezo = enderezoOtpauth(claveNova, campo('nome-entrada').value);

  // Sempre negro sobre branco, tamén en modo escuro
  const qr = toSvg(generate(enderezo), document, { on: 'black', off: 'white' });
  qr.classList.add('qr');
  qr.setAttribute('role', 'img');
  qr.setAttribute('aria-label', 'Código QR');

  // Substituír o QR anterior, se había
  elemento('qr').replaceChildren(qr);
}


/**
 * Pecha a vista aberta e volve á que corresponde aos datos. A clave
 * nova, se había, pérdese sen gardarse.
 */
function pecharVista(): void
{
  vista = 'ningunha';
  claveNova = null;
}


/**
 * Mostra ou retira o bloqueo por intentos nos campos onde se escribe o
 * código da persoa, e programa o repintado para cando acabe
 *
 * @param bloqueadoAta - hora ata a que non se aceptan códigos, ou null
 * @param agora - hora actual
 */
function pintarBloqueo(bloqueadoAta: number | null, agora: number): void
{
  const bloqueado = estaBloqueado(bloqueadoAta, agora);

  desactivar('codigo-pausa', bloqueado);
  desactivar('pausar', bloqueado);
  desactivar('codigo-quitar', bloqueado);
  desactivar('confirmar-quitar', bloqueado);

  if (temporizadorBloqueo !== null)
  {
    clearTimeout(temporizadorBloqueo);
    temporizadorBloqueo = null;
  }

  // Bloqueado: a mensaxe coa hora e o repintado para cando acabe.
  // Dentro do if, bloqueadoAta non é null.
  if (bloqueado && bloqueadoAta !== null)
  {
    const texto = 'Demasiados intentos. Proba de novo ' + textoHora(bloqueadoAta, agora) + '.';

    mostrarErro('erro-pausa', texto);
    mostrarErro('erro-quitar', texto);
    mostrandoBloqueo = true;

    temporizadorBloqueo = window.setTimeout(repintar, bloqueadoAta - agora + MARXE_MS);
    return;
  }

  // Xa non está bloqueado: borrar a mensaxe do bloqueo, se estaba. As
  // outras mensaxes de erro quedan: son do último código escrito.
  if (mostrandoBloqueo)
  {
    ocultarErro('erro-pausa');
    ocultarErro('erro-quitar');
    mostrandoBloqueo = false;
  }
}


/**
 * Pinta a sección da persoa de apoio. Chámaa main.ts cada vez que pinta
 * a páxina, cos datos que acaba de ler.
 *
 * @param persoa - datos da persoa de apoio
 * @param estado - estado da protección
 * @param espera - espera gardada
 * @param agora - hora actual
 */
export function pintarPersoa(persoa: Persoa, estado: Estado, espera: number, agora: number): void
{
  const estadoClave = persoa.estadoClave;

  // Se a persoa cambiou noutra pestana, a vista aberta xa non vale: non
  // se pode engadir se xa hai unha, nin quitar se non hai
  if (vista === 'alta' && estadoClave !== 'ningunha')
  {
    pecharVista();
  }

  if (vista === 'quitar' && estadoClave !== 'valida')
  {
    pecharVista();
  }

  // Coa clave non válida non se ve a sección: o aviso vai na tarxeta do
  // estado
  mostrar('seccion-persoa', estadoClave !== 'invalida');

  // Só se ve unha das catro vistas
  mostrar('persoa-sen', estadoClave === 'ningunha' && vista === 'ningunha');
  mostrar('persoa-alta', vista === 'alta');
  mostrar('persoa-con', estadoClave === 'valida' && vista === 'ningunha');
  mostrar('persoa-quitar', vista === 'quitar');

  // Engadir unha persoa cancela a pausa pedida: avisalo antes
  mostrar('nota-pausa-pedida', estado === 'pausaPedida');

  // Espera á que se volve ao quitar a persoa
  elemento('espera-ao-quitar').textContent = textoEspera(espera);

  // Mentres a protección non está activa, o formulario de pausa non se
  // ve: ao volver, que apareza baleiro
  if (estado !== 'activa')
  {
    campo('codigo-pausa').value = '';
    ocultarErro('erro-pausa');
  }

  pintarBloqueo(persoa.intentos.bloqueadoAta, agora);
}


/**
 * Abre a vista de engadir: crea unha clave nova (aínda sen gardar) e
 * mostra o seu QR
 */
function abrirAlta(): void
{
  vista = 'alta';
  claveNova = xerarClave();

  campo('nome-entrada').value = '';
  campo('codigo-alta').value = '';
  ocultarErro('erro-alta');

  elemento('clave-texto').textContent = clavePorGrupos(claveNova);
  debuxarQr();

  repintar();
}


/**
 * Comproba o primeiro código da persoa nova e, se é correcto, gárdaa.
 * Aquí non hai límite de intentos: a clave aínda está á vista na páxina.
 */
async function confirmarAlta(): Promise<void>
{
  const codigo = campo('codigo-alta').value;

  if (claveNova === null)
  {
    return;
  }

  if (!eCodigoBenEscrito(codigo))
  {
    mostrarErro('erro-alta', ERRO_FORMATO);
    return;
  }

  // Gardar a clave en variable: mentres se espera polo resultado, outra
  // pestana podería pechar a vista
  const clave = claveNova;
  const verificacion = await verificarCodigo(clave, codigo, null, Date.now());

  if (verificacion.resultado !== 'correcto' || verificacion.paso === null)
  {
    mostrarErro('erro-alta', ERRO_ALTA);
    return;
  }

  // Ler os datos agora: se noutra pestana xa se engadiu unha persoa, non
  // se substitúe (sería quitala sen o seu código)
  const persoa = await lerPersoa();

  if (persoa.estadoClave !== 'ningunha')
  {
    pecharVista();
    repintar();
    return;
  }

  // Engadir a persoa endurece a protección: cancela a pausa pedida. Unha
  // pausa xa empezada acaba á súa hora.
  const datos = await lerDatos();
  const estado = calcularEstado(datos.pausaDesde, datos.pausaAta, Date.now());

  if (estado === 'pausaPedida')
  {
    await borrarPausa();
  }

  pecharVista();
  await gardarPersoa(clave, verificacion.paso);
}


/**
 * Comproba o código da persoa de apoio escrito nun campo, co límite de
 * intentos, e mostra o erro se non vale
 *
 * @param idCampo - id do campo do código
 * @param idErro - id do parágrafo do erro
 * @returns o paso do código se é correcto, ou null se non
 */
async function comprobarCodigo(idCampo: string, idErro: string): Promise<number | null>
{
  const codigo = campo(idCampo).value;

  // Mal escrito: nunca podería ser correcto, así que non conta como fallo
  if (!eCodigoBenEscrito(codigo))
  {
    mostrarErro(idErro, ERRO_FORMATO);
    return null;
  }

  // Ler os datos agora, non os do último pintado
  const persoa = await lerPersoa();
  const agora = Date.now();

  // Sen clave válida, ningún código vale (a páxina non deixa chegar aquí)
  if (persoa.clave === null)
  {
    return null;
  }

  // Bloqueado: nin se comproba nin conta (a páxina xa mostra a mensaxe)
  if (estaBloqueado(persoa.intentos.bloqueadoAta, agora))
  {
    return null;
  }

  const verificacion = await verificarCodigo(persoa.clave, codigo, persoa.ultimoPaso, agora);

  if (verificacion.resultado === 'correcto')
  {
    ultimoCodigoMal = null;
    ocultarErro(idErro);
    campo(idCampo).value = '';
    return verificacion.paso;
  }

  // Xa usado: non conta como fallo nin pon os fallos a 0
  if (verificacion.resultado === 'xaUsado')
  {
    mostrarErro(idErro, ERRO_XA_USADO);
    return null;
  }

  // O mesmo código incorrecto outra vez seguida: repítese a mensaxe,
  // pero non conta como outro fallo
  const limpo = codigo.replace(/\s/g, '');

  if (limpo === ultimoCodigoMal)
  {
    mostrarErro(idErro, ERRO_INCORRECTO);
    return null;
  }

  ultimoCodigoMal = limpo;

  // Incorrecto: suma un fallo. Se chega ao máximo, ao gardalo repíntase
  // a páxina e aparece a mensaxe do bloqueo.
  const intentos = anotarFallo(persoa.intentos, duracionDoBloqueo(), agora);

  if (!estaBloqueado(intentos.bloqueadoAta, agora))
  {
    mostrarErro(idErro, ERRO_INCORRECTO);
  }

  await gardarIntentos(intentos);
  return null;
}


/**
 * Pausa xa, co código da persoa de apoio e a duración escollida
 */
async function pausarConCodigo(): Promise<void>
{
  const duracion = escollido('duracion');

  if (duracion === null)
  {
    return;
  }

  // Pausar só se a protección segue activa (por exemplo, se se preme
  // dúas veces). Antes de comprobar o código, para non gastalo.
  const datos = await lerDatos();
  const estado = calcularEstado(datos.pausaDesde, datos.pausaAta, Date.now());

  if (estado !== 'activa')
  {
    return;
  }

  const paso = await comprobarCodigo('codigo-pausa', 'erro-pausa');

  if (paso === null)
  {
    return;
  }

  // A pausa, o código usado e os fallos a 0, nunha soa escritura
  const pausa = calcularPausa(datos.espera, duracion, true, Date.now());
  await gardarPausaConCodigo(pausa, paso);
}


/**
 * Quita a persoa de apoio co seu código. Volve a espera.
 */
async function quitarConCodigo(): Promise<void>
{
  const paso = await comprobarCodigo('codigo-quitar', 'erro-quitar');

  if (paso === null)
  {
    return;
  }

  pecharVista();
  await borrarPersoa();
}


/**
 * Executa unha comprobación de código se non hai outra en curso
 *
 * @param accion - a comprobación (pausar, quitar ou confirmar a alta)
 */
async function unhaCadaVez(accion: () => Promise<void>): Promise<void>
{
  if (comprobando)
  {
    return;
  }

  comprobando = true;

  try
  {
    await accion();
  }
  finally
  {
    comprobando = false;
  }
}


/**
 * Deixa no campo só as cifras, como moito 6, cun espazo despois da
 * terceira («123 456»), como as mostra a app do móbil.
 *
 * Ao cambiar o valor dun campo, o navegador leva o cursor ao final.
 * Para que se poida corrixir unha cifra no medio, o cursor volve
 * poñerse detrás da mesma cifra na que estaba.
 *
 * @param campoCodigo - campo onde se escribe o código
 */
function formatarCodigo(campoCodigo: HTMLInputElement): void
{
  const valor = campoCodigo.value;

  // Onde está o cursor. Nun campo de texto sempre hai posición, pero
  // o tipo admite null: nese caso, ao final
  let cursor = valor.length;

  if (campoCodigo.selectionStart !== null)
  {
    cursor = campoCodigo.selectionStart;
  }

  // Cantas cifras hai á esquerda do cursor
  const antesDoCursor = valor.slice(0, cursor);
  let cifrasAntes = antesDoCursor.replace(/\D/g, '').length;

  // Quitar todo o que non sexa unha cifra
  const soCifras = valor.replace(/\D/g, '');

  // Un código ten 6 cifras: o resto sobra
  const cifras = soCifras.slice(0, DIXITOS);

  if (cifrasAntes > cifras.length)
  {
    cifrasAntes = cifras.length;
  }

  // Separar as tres primeiras das tres últimas
  let formatado = cifras;

  if (cifras.length > PRIMEIRO_GRUPO)
  {
    formatado = cifras.slice(0, PRIMEIRO_GRUPO) + ' ' + cifras.slice(PRIMEIRO_GRUPO);
  }

  // Se xa está ben, non tocar nada: o cursor queda onde está
  if (valor === formatado)
  {
    return;
  }

  campoCodigo.value = formatado;

  // Cursor detrás da mesma cifra; despois da terceira, contar tamén
  // o espazo
  let posicion = cifrasAntes;

  if (cifrasAntes > PRIMEIRO_GRUPO)
  {
    posicion = cifrasAntes + 1;
  }

  campoCodigo.setSelectionRange(posicion, posicion);
}


/**
 * Conecta os botóns e formularios da persoa de apoio
 *
 * @param pintarPaxina - función de main.ts que le os datos e pinta a
 *                       páxina enteira
 */
export function prepararPersoa(pintarPaxina: () => void): void
{
  repintar = pintarPaxina;

  // Os tres campos de código: só cifras, en dous grupos de tres
  const camposCodigo = ['codigo-alta', 'codigo-pausa', 'codigo-quitar'];

  for (const id of camposCodigo)
  {
    const campoCodigo = campo(id);

    campoCodigo.addEventListener('input', () =>
    {
      formatarCodigo(campoCodigo);
    });
  }

  // Engadir
  elemento('engadir-persoa').addEventListener('click', abrirAlta);
  elemento('nome-entrada').addEventListener('input', debuxarQr);

  elemento('cancelar-alta').addEventListener('click', () =>
  {
    pecharVista();
    repintar();
  });

  elemento('persoa-alta').addEventListener('submit', (evento) =>
  {
    // Non enviar o formulario: recargaría a páxina
    evento.preventDefault();
    unhaCadaVez(confirmarAlta);
  });

  // Quitar
  elemento('quitar-persoa').addEventListener('click', () =>
  {
    vista = 'quitar';
    campo('codigo-quitar').value = '';
    ocultarErro('erro-quitar');
    repintar();
  });

  elemento('cancelar-quitar').addEventListener('click', () =>
  {
    pecharVista();
    repintar();
  });

  elemento('persoa-quitar').addEventListener('submit', (evento) =>
  {
    evento.preventDefault();
    unhaCadaVez(quitarConCodigo);
  });

  // Pausar co código
  elemento('pausa-con-codigo').addEventListener('submit', (evento) =>
  {
    evento.preventDefault();
    unhaCadaVez(pausarConCodigo);
  });
}
