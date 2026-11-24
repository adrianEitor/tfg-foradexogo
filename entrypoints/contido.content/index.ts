// Análise do contido das páxinas (nivel 2).
//
// Por agora só observa: cando a páxina remata de cargar, le o texto e
// os botóns, busca neles as expresións das listas e, en modo
// desenvolvemento, mostra na consola o que atopou. A puntuación, a tapa
// e o bloqueo engadiranse despois sobre esta mesma base.

import { defineContentScript } from 'wxt/utils/define-content-script';   // declara o script para WXT
import { normalizar } from '@/analise/normalizar';                       // mesma forma ca as listas
import { buscarExpresions } from '@/analise/buscar';                     // busca de expresións
import {                                                                 // listas xa lidas e normalizadas
  VOCABULARIO_FORTE,
  VOCABULARIO_DEBIL,
  BOTONS_FORTES,
  BOTONS_DEBILES,
} from '@/analise/listas';
import { extraerTexto, extraerBotons } from './extraccion';             // lectura da páxina


export default defineContentScript(
{
  // Todas as webs http e https (o permiso xa está no manifesto)
  matches: ['*://*/*'],

  // Cando a páxina xa cargou. A tapa e a espera chegarán co bloqueo.
  runAt: 'document_idle',

  // Só a páxina principal, non os iframes (decisión do 22 de novembro)
  allFrames: false,

  main()
  {
    analizar();
  },
});


// Le a páxina, busca as expresións das listas e mostra o resultado
function analizar(): void
{
  // performance.now() dá o tempo en milisegundos: serve para medir
  // canto tarda a análise
  const inicio = performance.now();

  // 1. Ler a páxina: o texto normalízase aquí; os botóns xa veñen así
  const textoOrixinal = extraerTexto();
  const texto = normalizar(textoOrixinal);
  const botons = extraerBotons();

  // 2. Buscar cada lista no seu sitio: o vocabulario no texto (tema),
  //    os botóns só nos botóns (funcionalidade)
  const vocabularioForte = buscarExpresions(texto, VOCABULARIO_FORTE);
  const vocabularioDebil = buscarExpresions(texto, VOCABULARIO_DEBIL);
  const botonsFortes = buscarExpresions(botons, BOTONS_FORTES);
  const botonsDebiles = buscarExpresions(botons, BOTONS_DEBILES);

  const duracion = performance.now() - inicio;

  // 3. Mostrar o resultado só en modo desenvolvemento (npm run build:dev).
  //    Na versión final, Vite cambia import.meta.env.DEV por false e
  //    elimina este bloque enteiro.
  if (import.meta.env.DEV)
  {
    console.group(`[ForaDeXogo] ${location.hostname}`);
    // join xunta os elementos dunha lista nun só texto, separados por comas
    console.log('Vocabulario forte:', vocabularioForte.join(', '));
    console.log('Vocabulario débil:', vocabularioDebil.join(', '));
    console.log('Botóns fortes:', botonsFortes.join(', '));
    console.log('Botóns débiles:', botonsDebiles.join(', '));
    console.log(`Texto lido: ${textoOrixinal.length} caracteres · Tempo: ${duracion.toFixed(1)} ms`);
    console.groupEnd();

    // O resultado tamén se garda na páxina, no atributo data-foradexogo
    // de <html>, para consultalo desde ferramentas de depuración.
    // JSON.stringify convérteo en texto.
    const resumo =
    {
      vocabularioForte: vocabularioForte,
      vocabularioDebil: vocabularioDebil,
      botonsFortes: botonsFortes,
      botonsDebiles: botonsDebiles,
      caracteres: textoOrixinal.length,
      milisegundos: Math.round(duracion),
    };

    document.documentElement.dataset.foradexogo = JSON.stringify(resumo);
  }
}
