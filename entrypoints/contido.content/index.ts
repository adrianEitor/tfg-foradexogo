// Análise do contido das páxinas.
//
// O script entra cando a páxina empeza a cargar. Ao rematar o HTML
// analízaa por primeira vez e despois vixíaa: cada vez que chega
// contido novo e a páxina leva un momento sen cambiar, volve analizala.
// Faise o mesmo cando a web cambia de URL sen recargar.
//
// Cada análise mira a URL e le o texto, os botóns, as cotas, os nomes
// internos e os datos para buscadores, busca neles as expresións das
// listas e puntúa a páxina. Se a puntuación chega ao límite, a páxina
// substitúese pola de bloqueo. En modo desenvolvemento, ademais,
// móstrase na consola o resultado de cada análise.
//
// Mentres chega a primeira análise que le texto, a páxina vai tapada
// (tapa.ts): se non parece de xogo (sen tema), destápase ao momento; se
// parece, a tapa mantense ata o tempo máximo, por se chega o que falta
// para bloqueala.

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
import { puntuar, LIMITE } from '@/analise/puntuacion';                  // decisión final
import type { Puntuacion } from '@/analise/puntuacion';                  // resultado dunha análise
import {                                                                  // tapa mentres se analiza
  TEMPO_TAPA_MS,
  tapar,
  mostrarMensaxe,
  destapar,
  estaTapada,
  haiMensaxe,
} from './tapa';
import {                                                                  // lectura da páxina
  buscarCompartimentos,
  extraerTexto,
  extraerBotons,
  contarCotas,
  extraerNomes,
  extraerDatosBuscadores,
} from './extraccion';


// Freo: a páxina ten que levar este tempo sen cambios para volver
// analizala. Así non se analiza unha vez por cada anaco que chega.
const FREO_MS = 500;

// Tope: tempo máximo vixiando a páxina despois de cargala ou de cambiar
// de URL, porque algunhas webs non deixan de cambiar nunca.
const TOPE_MS = 30000;

// Que cambios se escoitan: elementos que entran ou saen, en todo o que
// hai dentro. Os cambios só de texto non, porque os marcadores en
// directo cambian varias veces por segundo.
const QUE_OBSERVAR: MutationObserverInit =
{
  childList: true,
  subtree: true,
};

// Contexto de WXT e observador. Créanse en main(): fóra del non hai
// navegador cando WXT le este ficheiro ao construír a extensión.
// Os temporizadores do contexto páranse sós se a extensión se
// actualiza coa pestana aberta.
let contexto: ContentScriptContext;
let observador: MutationObserver;

// Número da última análise, para a consola. Volve a 0 ao cambiar de URL.
let contadorPasadas = 0;

// Avisos do observador desde a última análise, para medir.
let avisos = 0;

// Momento do último cambio de URL, para a consola. null ata que cambia.
let momentoCambioUrl: number | null = null;

// Se se está vixiando a páxina. Ponse a false antes da última análise
// do tope, para que esta non volva acender o observador.
let observando = false;

// Temporizadores pendentes do freo, do tope e do fin da tapa, ou null
// se non hai.
// clearTimeout cancélaos polo número que devolveu setTimeout.
let freo: number | null = null;
let tope: number | null = null;
let finTapa: number | null = null;

// Se a páxina xa se está a bloquear. Desde ese momento non se volve
// vixiar nin se quita a tapa: a páxina vaise.
let bloqueada = false;


// Ferramenta de WXT para configurar o script.
export default defineContentScript(
{
  // Actívase en todas as webs http e https (o permiso xa está no manifesto)
  matches: ['*://*/*'],

  // Ao empezar a cargar, antes de que se pinte nada, para que a tapa
  // chegue a tempo. A análise espera igualmente a que remate o HTML.
  runAt: 'document_start',

  // Só a páxina principal, non os iframes
  allFrames: false,

  main(ctx)
  {
    // Só as páxinas HTML: un SVG ou un XML abertos directamente non
    // teñen texto que analizar
    if (document.contentType !== 'text/html')
    {
      return;
    }

    contexto = ctx;

    // Tapar xa, antes de que se pinte nada. O tempo máximo conta desde
    // que empezou a cargar: se xa pasou (un servidor moi lento), non se
    // tapa.
    const tempoRestante = TEMPO_TAPA_MS - performance.now();

    if (tempoRestante > 0)
    {
      tapar();
      rexistrarTapa('posta');
      armarFinTapa(tempoRestante);
    }

    // Crear o observador. Cada aviso arma o freo.
    observador = new MutationObserver(() =>
    {
      avisos = avisos + 1;
      armarFreo();
    });

    // Se a extensión se actualiza coa pestana aberta, este script
    // queda sen conexión con ela: deixar de vixiar e destapar
    ctx.onInvalidated(() =>
    {
      observando = false;
      observador.disconnect();
      quitarTapa('extensión actualizada');
    });

    // Empezar cando remate o HTML: antes, a páxina está a medio ler
    ctx.addEventListener(document, 'DOMContentLoaded', () =>
    {
      empezar();
    });
  },
});


/**
 * Primeira análise e comezo da vixilancia. A primeira análise vai sen
 * freo: o HTML acaba de rematar e xa hai algo que ler.
 */
function empezar(): void
{
  observando = true;
  facerPasada();
  armarTope();

  // Moitas webs cambian de páxina sen recargar (só reescriben o
  // contido), e entón este script non se volve executar. WXT avisa
  // deses cambios co evento wxt:locationchange.
  contexto.addEventListener(window, 'wxt:locationchange', () =>
  {
    cambiarDeUrl();
  });
}


/**
 * Cambio de URL sen recargar. Non se analiza ao momento: o aviso chega
 * cando empeza a navegación, a miúdo antes de que a web pinte a páxina
 * nova. Espérase a que se acougue, coma cando chega contido novo.
 * Non se volve tapar: o aviso tamén chega cos enlaces dentro da páxina
 * (#) e coas webs que cambian a URL ao baixar, e taparía unha páxina
 * que se está a ler.
 */
function cambiarDeUrl(): void
{
  // A propia redirección á páxina de bloqueo tamén avisa dun cambio de
  // URL: se xa se está a bloquear, non hai que volver vixiar
  if (bloqueada)
  {
    return;
  }

  contadorPasadas = 0;
  momentoCambioUrl = performance.now();

  // Volver escoitar xa, por se o tope apagara o observador: sen el,
  // nada alongaría o freo mentres se pinta a páxina nova
  observando = true;

  const compartimentos = buscarCompartimentos();
  observar(compartimentos);

  // Esperar a que se acougue e vixiala outra vez ata o tope
  armarFreo();
  armarTope();
}


/**
 * Analiza a páxina e volve observala, porque desde a última vez poden
 * ter aparecido compartimentos novos ou un <body> novo
 */
function facerPasada(): void
{
  contadorPasadas = contadorPasadas + 1;

  // Se a análise falla, a páxina non pode quedar tapada: quítase a tapa
  // e déixase o erro na consola
  let compartimentos: ShadowRoot[] = [];

  try
  {
    compartimentos = buscarCompartimentos();
    const resultado = analizar(contadorPasadas, compartimentos);

    // Se hai que bloquear, vaise xa á páxina de bloqueo, sen mostrar
    // antes a mensaxe da tapa
    if (resultado.puntuacion.bloquear)
    {
      bloquear();
    }
    else
    {
      decidirTapa(resultado);
    }
  }
  catch (erro)
  {
    console.error('[ForaDeXogo] Erro na análise:', erro);
    quitarTapa('erro na análise');
  }

  avisos = 0;

  // Despois do tope xa non se volve observar
  if (observando)
  {
    observar(compartimentos);
  }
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
 * Arma o freo. Se xa estaba armado, a espera empeza de novo: a análise
 * só chega cando pasa FREO_MS sen ningún aviso.
 */
function armarFreo(): void
{
  if (freo !== null)
  {
    clearTimeout(freo);
  }

  freo = contexto.setTimeout(() =>
  {
    freo = null;
    facerPasada();
  }, FREO_MS);
}


/**
 * Arma o tope. Se xa estaba armado, a conta empeza de novo.
 */
function armarTope(): void
{
  if (tope !== null)
  {
    clearTimeout(tope);
  }

  tope = contexto.setTimeout(() =>
  {
    tope = null;
    deixarDeVixiar();
  }, TOPE_MS);
}


/**
 * Apaga o observador ao cumprirse o tope. Se o freo tiña unha análise
 * pendente, faise agora, para non perder o último contido que chegou.
 */
function deixarDeVixiar(): void
{
  // Primeiro marcar que xa non se vixía, para que a última análise non
  // volva acender o observador
  observando = false;
  observador.disconnect();

  adiantarFreo();
}


/**
 * Se o freo ten unha análise pendente, faina xa en vez de esperar
 */
function adiantarFreo(): void
{
  if (freo !== null)
  {
    clearTimeout(freo);
    freo = null;
    facerPasada();
  }
}


/**
 * Decide que facer coa tapa na primeira análise que le texto: sen tema
 * quítase xa; con tema mantense ata o tempo máximo, coa mensaxe, por se
 * chega o que falta para bloquear. As análises seguintes xa non a tocan.
 */
function decidirTapa(resultado: Resultado): void
{
  // Sen tapa, ou xa decidida por unha análise anterior: nada que facer
  if (!estaTapada() || haiMensaxe())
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
    quitarTapa('sen tema');
  }
  else
  {
    mostrarMensaxe();
    rexistrarTapa('mantida, con mensaxe');
  }
}


/**
 * Deixa de vixiar a páxina e substitúea pola de bloqueo. A tapa non se
 * quita, para que a web non se vexa mentres se cambia de páxina.
 * location.replace substitúe a páxina no historial: ao ir atrás non se
 * volve á web bloqueada.
 */
function bloquear(): void
{
  bloqueada = true;

  // Parar a vixilancia e os temporizadores: xa non fai falta analizar máis
  observando = false;
  observador.disconnect();

  if (freo !== null)
  {
    clearTimeout(freo);
    freo = null;
  }

  if (tope !== null)
  {
    clearTimeout(tope);
    tope = null;
  }

  if (finTapa !== null)
  {
    clearTimeout(finTapa);
    finTapa = null;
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
  // Unha ruta relativa levaría a unha páxina da propia web.
  const destino = browser.runtime.getURL('/bloqueo.html') + '?' + parametros.toString();

  if (import.meta.env.DEV)
  {
    console.log(`[ForaDeXogo] Bloqueo aos ${Math.round(performance.now())} ms desde que se abriu a páxina`);
  }

  location.replace(destino);
}


/**
 * Arma o fin da tapa. Ao cumprirse o tempo máximo, faise antes a
 * análise que tiña pendente o freo, para decidir co contido máis novo.
 */
function armarFinTapa(espera: number): void
{
  finTapa = contexto.setTimeout(() =>
  {
    finTapa = null;
    adiantarFreo();
    quitarTapa('tempo máximo');
  }, espera);
}


/**
 * Quita a tapa, se está posta, e cancela o seu fin
 *
 * @param motivo - por que se quita, para a consola
 */
function quitarTapa(motivo: string): void
{
  // Se se está a bloquear, a tapa queda ata que chega a páxina de bloqueo
  if (!estaTapada() || bloqueada)
  {
    return;
  }

  if (finTapa !== null)
  {
    clearTimeout(finTapa);
    finTapa = null;
  }

  destapar();
  rexistrarTapa(`quitada (${motivo})`);
}


/**
 * Mostra na consola que lle pasa á tapa e cando, só en modo
 * desenvolvemento, para medir canto dura
 */
function rexistrarTapa(que: string): void
{
  if (import.meta.env.DEV)
  {
    console.log(`[ForaDeXogo] Tapa ${que} aos ${Math.round(performance.now())} ms desde que se abriu a páxina`);
  }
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
 * @param pasada - número desta análise (1 a primeira despois de cargar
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

  // 5. Ver se a páxina se declara noticia: restará na puntuación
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
  });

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
    console.log(`Decisión: ${decision} (tema ${puntuacion.tema} + funcionalidade ${puntuacion.funcionalidade} = ${suma}, límite ${LIMITE})`);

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
      console.log('Noticia: si (xa restada da funcionalidade)');
    }
    else
    {
      console.log('Noticia: non');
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
