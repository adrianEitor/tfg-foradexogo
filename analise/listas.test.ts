// Probas da lectura de listas. Execútanse con: npm test

import { describe, expect, it } from 'vitest';         // funcións para escribir probas
import {                                               // función e listas que se proban
  lerLista,
  VOCABULARIO_FORTE,
  VOCABULARIO_DEBIL,
  BOTONS_FORTES,
  BOTONS_DEBILES,
  NOMES_INTERNOS,
  PALABRAS_DOMINIO,
  PARAMETROS_AFILIADO,
} from '@/analise/listas';


// 1. A lectura dun texto de exemplo
describe('lerLista', () =>
{
  it('quita comentarios e liñas baleiras, e normaliza', () =>
  {
    const texto =
      '# Comentario de cabeceira\n' +
      '\n' +
      'Depósito Mínimo\n' +
      'rollover   # comentario ao final\n' +
      'casino\r\n';

    const resultado = lerLista(texto);

    expect(resultado).toEqual(['deposito minimo', 'rollover', 'casino']);
  });
});


// Comproba se a expresión a está dentro de b como palabras completas:
// «casino» está en «casino en vivo», pero non en «casinos»
function estaDentro(a: string, b: string): boolean
{
  const bConEspazos = ' ' + b + ' ';
  const aConEspazos = ' ' + a + ' ';

  return bConEspazos.includes(aConEspazos);
}


// 2. As regras das cabeceiras, comprobadas en cada lista real
const LISTAS =
[
  { nome: 'vocabulario_forte', expresions: VOCABULARIO_FORTE },
  { nome: 'vocabulario_debil', expresions: VOCABULARIO_DEBIL },
  { nome: 'botons_fortes', expresions: BOTONS_FORTES },
  { nome: 'botons_debiles', expresions: BOTONS_DEBILES },
  { nome: 'nomes_internos', expresions: NOMES_INTERNOS },
  { nome: 'palabras_dominio', expresions: PALABRAS_DOMINIO },
  { nome: 'parametros_afiliado', expresions: PARAMETROS_AFILIADO },
];

for (const lista of LISTAS)
{
  describe(lista.nome, () =>
  {
    it('non está baleira', () =>
    {
      expect(lista.expresions.length).toBeGreaterThan(0);
    });

    it('non ten expresións repetidas', () =>
    {
      // Un Set garda cada valor unha soa vez: se mide menos, había repetidas
      const unicas = new Set(lista.expresions);

      expect(unicas.size).toBe(lista.expresions.length);
    });

    it('ningunha expresión contén outra da mesma lista', () =>
    {
      // Recoller os pares problemáticos para que o erro diga cales son
      const pares: string[] = [];

      for (const a of lista.expresions)
      {
        for (const b of lista.expresions)
        {
          if (a !== b && estaDentro(a, b))
          {
            pares.push(`«${a}» dentro de «${b}»`);
          }
        }
      }

      expect(pares).toEqual([]);
    });
  });
}


// 3. Os dous eixes non se mesturan: unha expresión non pode estar nunha
// lista de tema (vocabulario) e nunha de funcionalidade (botóns). O
// texto dos botóns tamén é texto da páxina: sumaría nos dous eixes.
describe('tema e funcionalidade', () =>
{
  it('ningunha expresión está no vocabulario e nos botóns á vez', () =>
  {
    // Xuntar as listas de cada eixe
    const tema = [...VOCABULARIO_FORTE, ...VOCABULARIO_DEBIL];
    const funcionalidade = [...BOTONS_FORTES, ...BOTONS_DEBILES];

    // Recoller as que están nos dous, para que o erro diga cales son
    const repetidas: string[] = [];

    for (const expresion of tema)
    {
      if (funcionalidade.includes(expresion))
      {
        repetidas.push(expresion);
      }
    }

    expect(repetidas).toEqual([]);
  });
});
