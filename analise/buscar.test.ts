// Probas de buscarExpresions(). Execútanse con: npm test

import { describe, expect, it } from 'vitest';               // funcións para escribir probas
import { buscarExpresions } from '@/analise/buscar';         // función que se proba
import { normalizar } from '@/analise/normalizar';           // para preparar un texto real


// Cada caso: texto (xa normalizado), lista, o que debe devolver e por que
const CASOS =
[
  {
    motivo: 'atopa unha expresión de varias palabras',
    texto: 'consigue giros gratis hoy',
    lista: ['giros gratis'],
    esperado: ['giros gratis'],
  },
  {
    motivo: 'só palabras completas: casino non está en casinos',
    texto: 'los mejores casinos',
    lista: ['casino'],
    esperado: [],
  },
  {
    motivo: 'atopa expresións ao principio e ao final do texto',
    texto: 'casino y ruleta',
    lista: ['casino', 'ruleta'],
    esperado: ['casino', 'ruleta'],
  },
  {
    motivo: 'cada expresión conta unha vez aínda que se repita',
    texto: 'casino casino casino',
    lista: ['casino'],
    esperado: ['casino'],
  },
  {
    motivo: 'devolve as atopadas na orde da lista',
    texto: 'ruleta y casino',
    lista: ['casino', 'bingo', 'ruleta'],
    esperado: ['casino', 'ruleta'],
  },
  {
    motivo: 'sen coincidencias devolve unha lista baleira',
    texto: 'receta de tortilla de patatas',
    lista: ['casino', 'giros gratis'],
    esperado: [],
  },
];


describe('buscarExpresions', () =>
{
  // Unha proba por caso da táboa
  for (const caso of CASOS)
  {
    it(caso.motivo, () =>
    {
      const resultado = buscarExpresions(caso.texto, caso.lista);

      expect(resultado).toEqual(caso.esperado);
    });
  }

  // Un caso real de principio a fin: texto tal cal sae dunha web,
  // normalizado e buscado nunha lista
  it('funciona xunto con normalizar', () =>
  {
    const texto = normalizar('¡Reclama tus GIROS-Gratis y tu Bono de Bienvenida!');

    const resultado = buscarExpresions(texto, ['giros gratis', 'bono de bienvenida']);

    expect(resultado).toEqual(['giros gratis', 'bono de bienvenida']);
  });
});
