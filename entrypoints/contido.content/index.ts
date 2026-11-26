// Análise do contido das páxinas (nivel 2).
//
// Por agora só observa: cando a páxina remata de cargar, mira a URL e
// le o texto, os botóns, as cotas e os nomes internos, busca neles as
// expresións das listas e, en modo desenvolvemento, mostra na consola
// o que atopou. A puntuación, a tapa e o bloqueo engadiranse despois
// sobre esta mesma base.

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
  PARAMETROS_AFILIADO,
} from '@/analise/listas';
import {                                                                 // señais da URL
  palabrasNoDominio,
  eDominioEspello,
  parametrosDeAfiliado,
} from '@/analise/url';
import {                                                                 // lectura da páxina
  buscarCompartimentos,
  contarElementos,
  extraerTexto,
  extraerBotons,
  contarCotas,
  extraerNomes,
} from './extraccion';


// Momentos dos repasos, en milisegundos desde que se empeza a abrir a
// páxina. Referencia: Google considera boa unha páxina que mostra o seu
// contido principal en 2,5 s e mala se tarda máis de 4 s
// (https://web.dev/articles/lcp).
const REPASOS_MS = [2500, 6000];

// Número de elementos da páxina na última análise
let elementosAnalizados = 0;


export default defineContentScript(
{
  // Todas as webs http e https (o permiso xa está no manifesto)
  matches: ['*://*/*'],

  // Cando a páxina xa cargou. A tapa e a espera chegarán co bloqueo.
  runAt: 'document_idle',

  // Só a páxina principal, non os iframes
  allFrames: false,

  main()
  {
    iniciar();
  },
});


// Analiza a páxina ao rematar de cargar e prográmalle os repasos, porque
// moitas webs cargan parte do contido despois (catálogos, cotas...)
function iniciar(): void
{
  // Primeira análise
  const compartimentos = buscarCompartimentos();
  elementosAnalizados = contarElementos(compartimentos);
  analizar(1, compartimentos);

  // Programar cada repaso: a pasada 2 no primeiro momento, a 3 no seguinte
  let pasada = 1;

  for (const momento of REPASOS_MS)
  {
    pasada = pasada + 1;

    // Copia do número desta pasada para usala cando chegue o momento
    const estaPasada = pasada;

    // performance.now() dá os milisegundos desde que se empezou a abrir
    // a páxina. Se o momento xa pasou, espérase 0.
    let espera = momento - performance.now();

    if (espera < 0)
    {
      espera = 0;
    }

    // setTimeout executa repasar() cando pase o tempo indicado
    setTimeout(() =>
    {
      repasar(estaPasada);
    }, espera);
  }
}


// Volve analizar a páxina, pero só se cambiou o número de elementos:
// se non chegou nada novo, non paga a pena repetir a análise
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


// Le a páxina, busca as expresións das listas e mostra o resultado
function analizar(pasada: number, compartimentos: ShadowRoot[]): void
{
  // performance.now() dá o tempo en milisegundos: serve para medir
  // canto tarda a análise
  const inicio = performance.now();

  // 1. Mirar a URL: palabras do sector no dominio (tema), dominio
  //    espello e parámetros de afiliado (funcionalidade)
  const dominio = location.hostname;
  const palabrasDominio = palabrasNoDominio(dominio, PALABRAS_DOMINIO);
  const dominioEspello = eDominioEspello(dominio, PALABRAS_DOMINIO);
  const parametrosAfiliado = parametrosDeAfiliado(location.search, PARAMETROS_AFILIADO);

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

  const duracion = performance.now() - inicio;

  // 5. Mostrar o resultado só en modo desenvolvemento (npm run build:dev).
  //    Na versión final, Vite cambia import.meta.env.DEV por false e
  //    elimina este bloque enteiro.
  if (import.meta.env.DEV)
  {
    console.group(`[ForaDeXogo] ${location.hostname} · pasada ${pasada}`);
    // join xunta os elementos dunha lista nun só texto, separados por comas
    console.log('Palabras no dominio:', palabrasDominio.join(', '));
    console.log('Dominio espello:', dominioEspello);
    console.log('Parámetros de afiliado:', parametrosAfiliado.join(', '));
    console.log('Vocabulario forte:', vocabularioForte.join(', '));
    console.log('Vocabulario débil:', vocabularioDebil.join(', '));
    console.log('Botóns fortes:', botonsFortes.join(', '));
    console.log('Botóns débiles:', botonsDebiles.join(', '));
    console.log('Cotas:', cotas);
    console.log('Nomes internos:', nomesInternos.join(', '));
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
      parametrosAfiliado: parametrosAfiliado,
      vocabularioForte: vocabularioForte,
      vocabularioDebil: vocabularioDebil,
      botonsFortes: botonsFortes,
      botonsDebiles: botonsDebiles,
      cotas: cotas,
      nomesInternos: nomesInternos,
      caracteres: textoOrixinal.length,
      milisegundos: Math.round(duracion),
    };

    document.documentElement.dataset.foradexogo = JSON.stringify(resumo);
  }
}
