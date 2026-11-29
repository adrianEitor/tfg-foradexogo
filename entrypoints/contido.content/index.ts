// Análise do contido das páxinas.
//
// Cando a páxina remata de cargar, e cada vez que
// cambia a URL da páxina, mira a URL e le o texto, os botóns, as
// cotas, os nomes internos e os datos para buscadores, busca neles as
// expresións das listas, puntúa a páxina e, polo momento, en modo
// desenvolvemento mostra na consola o resultado. A tapa e o bloqueo engadiranse despois
// sobre esta mesma base.

// Repítese a análise varias veces se chegou contido novo.

import { defineContentScript } from 'wxt/utils/define-content-script';   // declara o script para WXT
import { normalizar } from '@/analise/normalizar';                       // mesma forma ca as listas
import { buscarExpresions } from '@/analise/buscar';                     // busca de expresións
import {                                                                 // listas xa lidas e normalizadas
  VOCABULARIO_FORTE,
  VOCABULARIO_DEBIL,
  BOTONS_FORTES,
  BOTONS_DEBILES,
  NOMES_INTERNOS,
  PALABRAS_DOMINIO,
} from '@/analise/listas';
import {                                                                 // sinais da URL
  palabrasNoDominio,
  eDominioEspello,
} from '@/analise/url';
import { eNoticia } from '@/analise/noticia';                           // páxinas que se declaran noticia
import { puntuar } from '@/analise/puntuacion';                         // decisión final
import {                                                                 // lectura da páxina
  buscarCompartimentos,
  contarElementos,
  extraerTexto,
  extraerBotons,
  contarCotas,
  extraerNomes,
  extraerDatosBuscadores,
} from './extraccion';


// Momentos dos repasos, en milisegundos despois da primeira análise.
const REPASOS_MS = [2500, 6000, 20000];

// Número de elementos que tiña a páxina na última análise. Os repasos
// compárano co actual: se é igual, non chegou nada novo e non se volve
// analizar.
let elementosAnalizados = 0;

// Ferramenta de WXT para configurar o script.
export default defineContentScript(
{
  // Actívase en todas as webs http e https (o permiso xa está no manifesto)
  matches: ['*://*/*'],

  // Cando a páxina xa cargou. A tapa e a espera chegarán co bloqueo.
  runAt: 'document_idle',

  // Só a páxina principal, non os iframes
  allFrames: false,

  main(ctx)
  {
    // Entramos na páxina e comeza a análise.
    iniciar();

    // Moitas webs cambian de páxina sen recargar (só reescriben o
    // contido), e entón este script non se volve executar. WXT avisa
    // deses cambios co evento wxt:locationchange: faise o mesmo ca ao
    // cargar a páxina.
    ctx.addEventListener(window, 'wxt:locationchange', () =>
    {
      iniciar();
    });
  },
});


/**
 * Analiza a páxina e prográmalle os repasos, porque moitas webs cargan
 * parte do contido despois (catálogos, cotas...)
 */
function iniciar(): void
{
  // Primeira análise
  // Buscar os compartimentos da páxina (Shadow DOM), que se len á parte
  const compartimentos = buscarCompartimentos();
  elementosAnalizados = contarElementos(compartimentos);

  // Primeira pasada
  analizar(1, compartimentos);

  // Programar os repasos. A pasada 1 foi a primeira análise, así que
  // os repasos son as pasadas 2, 3...
  for (let i = 0; i < REPASOS_MS.length; i++)
  {
    const pasada = i + 2;
    const momento = REPASOS_MS[i];

    // setTimeout executa repasar() cando pase o tempo indicado
    setTimeout(() =>
    {
      repasar(pasada);
    }, momento);
  }
}


/**
 * Volve analizar a páxina, pero só se cambiou o número de elementos:
 * se non chegou nada novo, non paga a pena repetir a análise
 *
 * @param pasada - número desta análise (1 a primeira, 2, 3... os repasos)
 */
function repasar(pasada: number): void
{
  const compartimentos = buscarCompartimentos();
  const elementos = contarElementos(compartimentos);

  if (elementos === elementosAnalizados)
  {
    return;
  }

  elementosAnalizados = elementos;
  analizar(pasada, compartimentos);
}


/**
 * Le a páxina, busca as expresións das listas e mostra o resultado
 *
 * @param pasada - número desta análise (1 a primeira, 2, 3... os repasos)
 * @param compartimentos - os compartimentos (Shadow DOM) da páxina, xa
 *   buscados con buscarCompartimentos()
 */
function analizar(pasada: number, compartimentos: ShadowRoot[]): void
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

  // 6. Puntuar e decidir. Por agora só se mostra: o bloqueo chegará despois.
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

  // 7. Mostrar o resultado só en modo desenvolvemento (npm run build:dev).
  //    Na versión final, Vite cambia import.meta.env.DEV por false e
  //    elimina este bloque enteiro.
  if (import.meta.env.DEV)
  {
    console.group(`[ForaDeXogo] ${location.hostname} · pasada ${pasada}`);
    // join xunta os elementos dunha lista nun só texto, separados por comas
    console.log('Palabras no dominio:', palabrasDominio.join(', '));
    console.log('Dominio espello:', dominioEspello);
    console.log('Vocabulario forte:', vocabularioForte.join(', '));
    console.log('Vocabulario débil:', vocabularioDebil.join(', '));
    console.log('Botóns fortes:', botonsFortes.join(', '));
    console.log('Botóns débiles:', botonsDebiles.join(', '));
    console.log(`Cotas: ${cotas.total} (con clic: ${cotas.conClic})`);
    console.log('Nomes internos:', nomesInternos.join(', '));
    console.log('Noticia:', noticia);
    console.log(`Puntos: tema ${puntuacion.tema}, funcionalidade ${puntuacion.funcionalidade} → bloquear: ${puntuacion.bloquear}`);
    console.log(`Texto lido: ${textoOrixinal.length} caracteres · Tempo: ${duracion.toFixed(1)} ms`);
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
}
