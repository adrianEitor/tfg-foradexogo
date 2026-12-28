// Análise do contido das páxinas.
//
// O script entra cando a páxina empeza a cargar. Ao rematar o HTML
// analízaa por primeira vez e despois contrólaa: cada vez que chega
// contido novo e a páxina leva un momento sen cambiar, volve analizala.
// Faise o mesmo cando a web cambia de URL sen recargar.
//
// Cada análise mira a URL e le o texto, os botóns, as cotas, os nomes
// internos e os datos para buscadores, busca neles as expresións das
// listas e puntúa a páxina. Se a puntuación chega ao límite do nivel de
// detección escollido, a páxina substitúese pola de bloqueo. En modo
// desenvolvemento, ademais, móstrase na consola o resultado de cada
// análise.
//
// Mentres chega a primeira análise que le algún carácter, a páxina vai
// cuberta cun overlay (overlay.ts): se non parece de xogo (sen tema),
// quítase ao momento; se parece, mantense ata o tempo máximo, por se
// chega o que falta para bloqueala.
//
// Se a protección está en pausa, a análise do contido está desactivada ou
// a web está permitida (control de acceso), quítase o overlay e non se
// analiza a páxina. Só se mira ao cargala: unha pausa que empeza coa
// páxina aberta cóntase na seguinte carga. Ao rematar a pausa, ao activar
// a análise, ao aumentar o nivel ou ao quitar unha web das permitidas, o
// service worker recarga as pestanas.
//
// Orde do ficheiro: cada función defínese antes de usala.

import { defineContentScript } from 'wxt/utils/define-content-script';    // declara o script para WXT
import { browser } from 'wxt/browser';                                    // dirección da páxina de bloqueo
import type { ContentScriptContext } from 'wxt/utils/content-script-context';  // tipo do contexto de WXT
import { normalizar } from '@/analise/normalizar';                        // mesma forma ca as listas
import { buscarExpresions } from '@/analise/buscar';                      // busca de expresións
import {                                                                  // listas xa lidas e normalizadas
  VOCABULARIO_FORTE,
  VOCABULARIO_DEBIL,
  BOTONS_FORTES,
  BOTONS_DEBILES,
  NOMES_INTERNOS,
  PALABRAS_DOMINIO,
} from '@/analise/listas';
import {                                                                  // sinais da URL
  palabrasNoDominio,
  eDominioEspello,
} from '@/analise/url';
import { eNoticia } from '@/analise/noticia';                            // páxinas que se declaran noticia
import { puntuar, limiteDoNivel } from '@/analise/puntuacion';           // decisión final
import type { Puntuacion } from '@/analise/puntuacion';                  // resultado dunha análise
import {                                                                  // overlay mentres se analiza
  TEMPO_OVERLAY_MS,
  mostrarOverlay,
  mostrarMensaxe,
  retirarOverlay,
  haiOverlay,
  haiMensaxe,
} from './overlay';
import {                                                                  // lectura da páxina
  buscarCompartimentos,
  extraerTexto,
  extraerBotons,
  contarCotas,
  extraerNomes,
  extraerDatosBuscadores,
} from './extraccion';
import { lerDatos } from '@/control_acceso/datos';                       // pausa e axustes do bloqueo
import type { Datos } from '@/control_acceso/datos';                     // datos xa comprobados
import { axustesPorDefecto } from '@/control_acceso/axustes';            // nivel de detección por defecto
import { calcularEstado } from '@/control_acceso/estado';                // estado da protección
import { estaPermitido } from '@/control_acceso/dominios';               // se a web está permitida


// Freno: a páxina ten que levar este tempo sen cambios para volver
// analizala. Así non se analiza unha vez por cada anaco que chega.
const FRENO_MS = 500;

// Tope: tempo máximo controlando a páxina despois de cargala ou de cambiar
// de URL, porque algunhas webs non deixan de cambiar nunca.
const TOPE_MS = 30000;

// Obsérvanse os elementos que se engaden ou se quitan da páxina. Os
// cambios dentro dun texto que xa está non, porque hai webs que cambian
// textos continuamente e a páxina analizaríase sen parar.
const QUE_OBSERVAR: MutationObserverInit =
{
  childList: true,   // elementos que se engaden ou se quitan
  subtree: true,     // en calquera parte, non só nos fillos directos
};

// O contexto e o observador créanse dentro de main(). Ao construír a
// extensión, WXT só le de aquí a configuración do final do ficheiro
// (en que webs entra o script e cando) para o manifesto; main()
// execútase despois, en cada páxina, que é onde existe o observador.
// O contexto serve para cando a extensión se actualiza, se recarga ou
// se desactiva coa pestana aberta: o script vello queda na páxina, e
// os temporizadores do contexto páranse sós para que deixe de traballar.
let contexto: ContentScriptContext;
let observador: MutationObserver;

// Número da última análise, para a consola. Volve a 0 ao cambiar de URL.
let contadorPasadas = 0;

// Avisos do observador desde a última análise, para medir.
let avisos = 0;

// Momento do último cambio de URL, para a consola. null ata que cambia.
let momentoCambioUrl: number | null = null;

// Se se está controlando a páxina. Ponse a false antes da última análise
// do tope, para que esta non volva acender o observador.
let observando = false;

// Temporizadores pendentes do freno, do tope e do fin do overlay. Cada un
// garda o número que devolve setTimeout, para poder cancelalo con
// clearTimeout; null se non hai ningún pendente.
let freno: number | null = null;
let tope: number | null = null;
let finOverlay: number | null = null;

// Puntos que fan falta para bloquear a páxina. Empeza co límite do nivel
// por defecto, por se non se poden ler os axustes; haiQueAnalizar() pon o
// do nivel escollido.
let limite = limiteDoNivel(axustesPorDefecto().nivelDeteccion);

// Se a páxina xa se está a bloquear. Desde ese momento non se volve
// controlar nin se quita o overlay, porque a páxina vai ser substituída
// pola de bloqueo.
let bloqueada = false;


/**
 * Devolve as expresións atopadas separadas por comas, ou «(nada)» se
 * non hai ningunha, para que na consola non quede a liña baleira
 */
function listaOuNada(lista: string[]): string
{
  if (lista.length === 0)
  {
    return '(nada)';
  }

  // join xunta os elementos dunha lista nun só texto, separados por comas
  return lista.join(', ');
}


/**
 * Devolve «si» ou «non», para mostrar un valor verdadeiro ou falso na
 * consola
 */
function siOuNon(valor: boolean): string
{
  if (valor)
  {
    return 'si';
  }

  return 'non';
}


/**
 * Resultado dunha análise: a puntuación e cantos caracteres de texto
 * se leron
 */
interface Resultado
{
  puntuacion: Puntuacion;
  caracteres: number;
}


/**
 * Le a páxina, busca as expresións das listas, mostra o resultado e
 * devolve a puntuación e cantos caracteres leu
 *
 * @param pasada - só para consola, número desta análise (1 a primeira despois de cargar
 *   ou de cambiar de URL, 2, 3... as que veñen despois)
 * @param compartimentos - os compartimentos (Shadow DOM) da páxina, xa
 *   buscados con buscarCompartimentos()
 */
function analizar(pasada: number, compartimentos: ShadowRoot[]): Resultado
{

  // performance.now() dá o tempo en milisegundos: serve para medir
  // canto tarda a análise
  const inicio = performance.now();

  // 1. Mirar o nome da web: palabras do sector e dominio espello (tema)
  const dominio = location.hostname;
  const palabrasDominio = palabrasNoDominio(dominio, PALABRAS_DOMINIO);
  const dominioEspello = eDominioEspello(dominio, PALABRAS_DOMINIO);

  // 2. Ler a páxina e os seus compartimentos (Shadow DOM). O texto
  //    normalízase aquí; os botóns e os nomes internos xa veñen así.
  const textoOrixinal = extraerTexto(compartimentos);
  const texto = normalizar(textoOrixinal);
  const botons = extraerBotons(compartimentos);
  const nomes = extraerNomes(compartimentos);

  // 3. Buscar cada lista no seu sitio: o vocabulario no texto (tema),
  //    os botóns só nos botóns e os nomes internos só nos nomes
  //    (funcionalidade)
  const vocabularioForte = buscarExpresions(texto, VOCABULARIO_FORTE);
  const vocabularioDebil = buscarExpresions(texto, VOCABULARIO_DEBIL);
  const botonsFortes = buscarExpresions(botons, BOTONS_FORTES);
  const botonsDebiles = buscarExpresions(botons, BOTONS_DEBILES);
  const nomesInternos = buscarExpresions(nomes, NOMES_INTERNOS);

  // 4. Contar as cotas (funcionalidade): mírase o código da páxina,
  //    non o texto normalizado
  const cotas = contarCotas(compartimentos);

  // 5. Ver se a páxina se declara noticia ou medio: restará na puntuación
  const bloquesDatos = extraerDatosBuscadores();
  const noticia = eNoticia(bloquesDatos);

  // 6. Puntuar e decidir. Quen bloquea é facerPasada(), co resultado.
  const puntuacion = puntuar(
  {
    palabrasDominio: palabrasDominio,
    dominioEspello: dominioEspello,
    vocabularioForte: vocabularioForte,
    vocabularioDebil: vocabularioDebil,
    botonsFortes: botonsFortes,
    botonsDebiles: botonsDebiles,
    nomesInternos: nomesInternos,
    cotasConClic: cotas.conClic,
    noticia: noticia,
  }, limite);

  const duracion = performance.now() - inicio;

  // 7. Mostrar o resultado só en modo desenvolvemento (npm run build:dev),
  //    na mesma orde ca a puntuación: a decisión e despois o tema, a
  //    funcionalidade e a resta, cada un coas súas sinais.
  //    Na versión final, Vite cambia import.meta.env.DEV por false e
  //    elimina este bloque enteiro.
  if (import.meta.env.DEV)
  {
    let decision = 'non bloquear';

    if (puntuacion.bloquear)
    {
      decision = 'bloquear';
    }

    const suma = puntuacion.tema + puntuacion.funcionalidade;

    // console.group abre un grupo que se pode pregar; console.groupEnd péchao.
    // Os grupos poden ir uns dentro doutros.
    console.group(`[ForaDeXogo] ${location.hostname} - pasada ${pasada}`);
    console.log(`Decisión: ${decision} (tema ${puntuacion.tema} + funcionalidade ${puntuacion.funcionalidade} = ${suma}, límite ${limite})`);

    // Tema: se a web trata de xogo
    console.group(`Tema: ${puntuacion.tema}`);
    console.log('Palabras no dominio:', listaOuNada(palabrasDominio));
    console.log('Dominio espello:', siOuNon(dominioEspello));
    console.log('Vocabulario forte:', listaOuNada(vocabularioForte));
    console.log('Vocabulario débil:', listaOuNada(vocabularioDebil));
    console.groupEnd();

    // Funcionalidade: se a web permite xogar
    console.group(`Funcionalidade: ${puntuacion.funcionalidade}`);
    console.log('Botóns fortes:', listaOuNada(botonsFortes));
    console.log('Botóns débiles:', listaOuNada(botonsDebiles));
    console.log(`Cotas: ${cotas.total} (con clic: ${cotas.conClic})`);
    console.log('Nomes internos:', listaOuNada(nomesInternos));
    console.groupEnd();

    // Resta: os puntos de funcionalidade de arriba xa a levan aplicada
    console.group('Resta');

    if (noticia)
    {
      console.log('Noticia ou medio: si (xa restada da funcionalidade)');
    }
    else
    {
      console.log('Noticia ou medio: non');
    }

    console.groupEnd();

    console.log(`Texto lido: ${textoOrixinal.length} caracteres - Tempo: ${duracion.toFixed(1)} ms`);
    // Momento da análise: desde que se abriu a páxina e, se cambiou de
    // URL sen recargar, tamén desde ese cambio
    let momento = `${Math.round(inicio)} ms desde que se abriu a páxina`;

    if (momentoCambioUrl !== null)
    {
      const desdeCambio = inicio - momentoCambioUrl;
      momento = momento + ` (${Math.round(desdeCambio)} ms desde o cambio de URL)`;
    }

    console.log(`Avisos desde a pasada anterior: ${avisos} - Momento: ${momento}`);
    console.groupEnd();

    // O resultado tamén se garda na páxina, no atributo data-foradexogo
    // de <html>, para consultalo desde ferramentas de depuración.
    // JSON.stringify convérteo en texto.
    const resumo =
    {
      pasada: pasada,
      palabrasDominio: palabrasDominio,
      dominioEspello: dominioEspello,
      vocabularioForte: vocabularioForte,
      vocabularioDebil: vocabularioDebil,
      botonsFortes: botonsFortes,
      botonsDebiles: botonsDebiles,
      cotas: cotas.total,
      cotasConClic: cotas.conClic,
      nomesInternos: nomesInternos,
      noticia: noticia,
      tema: puntuacion.tema,
      funcionalidade: puntuacion.funcionalidade,
      bloquear: puntuacion.bloquear,
      caracteres: textoOrixinal.length,
      milisegundos: Math.round(duracion),
    };

    document.documentElement.dataset.foradexogo = JSON.stringify(resumo);
  }

  return {
    puntuacion: puntuacion,
    caracteres: textoOrixinal.length,
  };
}


/**
 * Mostra na consola que lle pasa ao overlay e cando, só en modo
 * desenvolvemento, para medir canto dura
 */
function rexistrarOverlay(que: string): void
{
  if (import.meta.env.DEV)
  {
    console.log(`[ForaDeXogo] Overlay ${que} aos ${Math.round(performance.now())} ms desde que se abriu a páxina`);
  }
}


/**
 * Quita o overlay, se está posto, e cancela o seu fin
 *
 * @param motivo - por que se quita, para a consola
 */
function quitarOverlay(motivo: string): void
{
  // Se se está a bloquear, o overlay queda ata que chega a páxina de
  // bloqueo
  if (!haiOverlay() || bloqueada)
  {
    return;
  }

  if (finOverlay !== null)
  {
    clearTimeout(finOverlay);
    finOverlay = null;
  }

  retirarOverlay();
  rexistrarOverlay(`quitado (${motivo})`);
}


/**
 * Decide que facer co overlay. Chámase en cada análise que non
 * bloquea, pero decide como moito unha vez: na primeira que le texto co
 * overlay posto. Sen tema quítase xa; con tema mantense coa mensaxe ata
 * o tempo máximo, por se chega o que falta para bloquear. Despois, as
 * análises seguintes xa non cambian a decisión: nin quitan o overlay
 * mantido nin o volven poñer.
 */
function decidirOverlay(resultado: Resultado): void
{
  // Sen overlay, ou xa decidido por unha análise anterior: nada que facer
  if (!haiOverlay() || haiMensaxe())
  {
    return;
  }

  // Unha páxina aínda sen texto (a web constrúea despois) non di se é
  // de xogo: decide a seguinte análise que lea algo, ou o tempo máximo
  if (resultado.caracteres === 0)
  {
    return;
  }

  if (resultado.puntuacion.tema === 0)
  {
    quitarOverlay('sen tema');
  }
  else
  {
    mostrarMensaxe();
    rexistrarOverlay('mantido, con mensaxe');
  }
}


/**
 * Deixa de controlar a páxina e substitúea pola de bloqueo. O overlay
 * non se quita, para que a web non se vexa mentres se cambia de páxina.
 * location.replace substitúe a páxina no historial: ao ir atrás non se
 * volve á web bloqueada.
 */
function bloquear(): void
{
  // Para que calquer código que se execute después lo sepa.
  bloqueada = true;

  // Parar o control e os temporizadores: xa non fai falta analizar máis
  observando = false;
  observador.disconnect();

  if (freno !== null)
  {
    clearTimeout(freno);
    freno = null;
  }

  if (tope !== null)
  {
    clearTimeout(tope);
    tope = null;
  }

  if (finOverlay !== null)
  {
    clearTimeout(finOverlay);
    finOverlay = null;
  }

  // Á páxina de bloqueo pásase só a orixe (https://dominio), nunca a URL
  // enteira: a ruta e a busca poden levar datos persoais e quedarían no
  // historial
  const parametros = new URLSearchParams(
  {
    fonte: 'contido',
    url: location.origin,
  });

  // getURL dá a dirección dentro da extensión (chrome-extension://...).
  const destino = browser.runtime.getURL('/bloqueo.html') + '?' + parametros.toString();

  if (import.meta.env.DEV)
  {
    console.log(`[ForaDeXogo] Bloqueo aos ${Math.round(performance.now())} ms desde que se abriu a páxina`);
  }

  // Substitúe a páxina no historial: ao ir atrás non se volve á web bloqueada
  location.replace(destino);
}


/**
 * Escoita os cambios do <body> e dos compartimentos (Shadow DOM). Os
 * compartimentos obsérvanse á parte porque o que pasa dentro deles non
 * chega ao <body>. Repetir observe() sobre o mesmo elemento non duplica
 * os avisos.
 */
function observar(compartimentos: ShadowRoot[]): void
{
  // Algunhas webs substitúen o <body> enteiro ao cambiar de páxina:
  // obsérvase sempre o actual
  if (document.body !== null)
  {
    observador.observe(document.body, QUE_OBSERVAR);
  }

  for (const compartimento of compartimentos)
  {
    observador.observe(compartimento, QUE_OBSERVAR);
  }
}


/**
 * Analiza a páxina e volve observala, porque desde a última vez poden
 * ter aparecido compartimentos novos ou un <body> novo
 */
function facerPasada(): void
{
  // Só para depuración.
  contadorPasadas = contadorPasadas + 1;

  // Se a análise falla, a páxina non pode quedar cuberta: quítase o
  // overlay e déixase o erro na consola
  let compartimentos: ShadowRoot[] = [];

  try
  {
    compartimentos = buscarCompartimentos();
    const resultado = analizar(contadorPasadas, compartimentos);

    // Se hai que bloquear, vaise xa á páxina de bloqueo, sen mostrar
    // antes a mensaxe do overlay
    if (resultado.puntuacion.bloquear)
    {
      bloquear();
    }
    else
    {
      decidirOverlay(resultado);
    }
  }
  catch (erro)
  {
    // Depuración.
    console.error('[ForaDeXogo] Erro na análise:', erro);

    // Se a extensión falla, o usuario navega normal
    quitarOverlay('erro na análise');
  }

  // Só para depuración.
  avisos = 0;

  // Volver observar, por se apareceron compartimentos novos ou un
  // <body> novo. Despois do tope ou dun bloqueo, xa non.
  if (observando)
  {
    observar(compartimentos);
  }
}


/**
 * Programa o freno. Se xa estaba programado, a espera empeza de novo:
 * a análise só chega cando pasa FRENO_MS sen ningún aviso.
 * Chámase cada vez que chega un aviso do observador.
 */
function programarFreno(): void
{
  // Se xa había un freno pendente, cancélase: a conta empeza de novo
  if (freno !== null)
  {
    clearTimeout(freno);
  }

  // Programar a análise
  freno = contexto.setTimeout(() =>
  {
    freno = null;
    facerPasada();
  }, FRENO_MS);
}


/**
 * Se o freno ten unha análise pendente, faina xa en vez de esperar
 */
function adiantarFreno(): void
{
  if (freno !== null)
  {
    clearTimeout(freno);
    freno = null;
    facerPasada();
  }
}


/**
 * Apaga o observador ao cumprirse o tope. Se o freno tiña unha análise
 * pendente, faise xa: así o control remata xusto no tope, sen nada
 * pendente despois.
 */
function deixarDeControlar(): void
{
  // Primeiro marcar que xa non se controla, para que a última análise non
  // volva acender o observador
  observando = false;

  // Os cambios da web xa non xeran avisos
  observador.disconnect();

  adiantarFreno();
}


/**
 * Programa o tope. Se xa estaba programado, a conta empeza de novo.
 * Chámase só ao empezar e ao cambiar de URL.
 */
function programarTope(): void
{
  // Se xa había un tope pendente, cancélase: a conta empeza de novo
  if (tope !== null)
  {
    clearTimeout(tope);
  }

  // Ao cumprirse, deixar de controlar a páxina
  tope = contexto.setTimeout(() =>
  {
    tope = null;
    deixarDeControlar();
  }, TOPE_MS);
}


/**
 * Programa o fin do overlay. Ao cumprirse o tempo máximo, faise antes a
 * análise que tiña pendente o freno, para decidir co contido máis novo.
 * Chámase unha vez por páxina.
 */
function programarFinOverlay(espera: number): void
{
  finOverlay = contexto.setTimeout(() =>
  {
    finOverlay = null;
    adiantarFreno();
    quitarOverlay('tempo máximo');
  }, espera);
}


/**
 * Cambio de URL sen recargar. Non se analiza ao momento: o aviso chega
 * cando empeza a navegación, a miúdo antes de que a web pinte a páxina
 * nova. Espérase a que se estabilice, coma cando chega contido novo.
 * Non se volve mostrar o overlay: o aviso tamén chega cos enlaces
 * dentro da páxina (#) e coas webs que cambian a URL ao baixar, e
 * cubriría unha páxina que se está a ler.
 */
function cambiarDeUrl(): void
{
  // A propia redirección á páxina de bloqueo tamén avisa dun cambio de
  // URL: se xa se está a bloquear, non hai que volver controlar
  if (bloqueada)
  {
    return;
  }

  // Só para depuración.
  contadorPasadas = 0;
  momentoCambioUrl = performance.now();

  // Volver controlar, por se o tope apagara o observador: sen el, a
  // páxina nova analizaríase só unha vez
  observando = true;
  const compartimentos = buscarCompartimentos();
  observar(compartimentos);

  // Esperar a que se estabilice e controlala outra vez ata o tope
  programarFreno();
  programarTope();
}


/**
 * Primeira análise e comezo do control. A primeira análise vai
 * sen freno: o HTML acaba de rematar e xa hai algo que ler.
 */
function empezar(): void
{
  observando = true;
  facerPasada();
  programarTope();

  // Moitas webs cambian de páxina sen recargar (só reescriben o
  // contido), e entón este script non se volve executar. WXT avisa
  // deses cambios co evento wxt:locationchange.
  // Antes non hai nada que reiniciar, por iso se rexistra aquí e non
  // en main()
  contexto.addEventListener(window, 'wxt:locationchange', () =>
  {
    cambiarDeUrl();
  });
}


/**
 * Mira se hai que analizar a páxina: non se analiza en pausa, coa análise
 * do contido desactivada nin se a web está permitida. Neses casos quita o
 * overlay xa, sen esperar a que remate o HTML, para que a páxina se vexa
 * canto antes. Se hai que analizala, deixa posto o límite do nivel de
 * detección escollido.
 *
 * Se non se pode ler o almacenamento, analízase co nivel por defecto: a
 * protección séguese aplicando.
 */
async function haiQueAnalizar(): Promise<boolean>
{
  // Ler a pausa e os axustes. É o único paso que pode fallar.
  let datos: Datos;

  try
  {
    datos = await lerDatos();
  }
  catch (erro)
  {
    console.error('[ForaDeXogo] Non se puido ler o estado da protección:', erro);
    return true;
  }

  // Calcular o estado coa hora actual. Unha pausa pedida aínda non
  // conta: a protección segue activa ata que acabe a espera.
  const estado = calcularEstado(datos.pausaDesde, datos.pausaAta, Date.now());

  if (estado === 'enPausa')
  {
    quitarOverlay('protección en pausa');
    return false;
  }

  if (!datos.axustes.contido)
  {
    quitarOverlay('análise do contido desactivada');
    return false;
  }

  if (estaPermitido(location.hostname, datos.axustes.permitidas))
  {
    quitarOverlay('web permitida');
    return false;
  }

  // Analízase: co límite do nivel escollido
  limite = limiteDoNivel(datos.axustes.nivelDeteccion);

  return true;
}


// Ferramenta de WXT para configurar o script.
export default defineContentScript(
{
  // Actívase en todas as webs http e https (o permiso xa está no manifesto)
  matches: ['*://*/*'],

  // Ao empezar a cargar, antes de que se pinte nada, para que o overlay
  // chegue a tempo. A análise espera igualmente a que remate o HTML.
  runAt: 'document_start',

  // Só a páxina principal, non os iframes
  allFrames: false,

  // Código que executa o content script unha vez en cada páxina.
  main(ctx)
  {
    // Só as páxinas HTML: un SVG ou un XML abertos directamente non
    // teñen texto que analizar
    if (document.contentType !== 'text/html')
    {
      return;
    }

    contexto = ctx;

    // Se xa se decidiu bloquear a páxina, a web non pode preguntar
    // «Queres saír?»: se a persoa cancelase, a web seguiría á vista.
    // Rexístrase ao empezar a cargar, para executarse antes ca os da web.
    window.addEventListener('beforeunload', (evento) =>
    {
      if (bloqueada)
      {
        evento.stopImmediatePropagation();
      }
    }, true);

    // Mostrar o overlay xa, antes de que se pinte nada. O tempo máximo
    // conta desde que empezou a cargar: se xa pasou (un servidor moi
    // lento), non se mostra.
    // performance.now() dá o tempo en milisegundos desde que se empezou
    // a cargar a páxina
    const tempoRestante = TEMPO_OVERLAY_MS - performance.now();

    if (tempoRestante > 0)
    {
      mostrarOverlay();

      // Só para depuración.
      rexistrarOverlay('posto');

      // Quítase o overlay ao tempo máximo.
      programarFinOverlay(tempoRestante);
    }

    // Crear o observador. Cada aviso programa o freno.
    observador = new MutationObserver(() =>
    {
      avisos = avisos + 1;
      programarFreno();
    });

    // Se a extensión se actualiza ou se desactiva coa pestana aberta,
    // deixar de controlar e quitar o overlay
    ctx.onInvalidated(() =>
    {
      observando = false;
      observador.disconnect();
      quitarOverlay('extensión actualizada');
    });

    // Preguntar xa se hai que analizar a páxina, sen esperar a resposta:
    // chega en poucos milisegundos, mentres o navegador segue lendo o
    // HTML
    const decision = haiQueAnalizar();

    // Empezar a analizar cando remate o HTML: antes, a páxina está a
    // medio ler. O aviso rexístrase xa, para non perdelo; dentro
    // espérase á decisión, que case sempre xa chegou.
    ctx.addEventListener(document, 'DOMContentLoaded', async () =>
    {
      const analizarPaxina = await decision;

      if (analizarPaxina)
      {
        empezar();
      }
    });
  },
});
