// Probas da puntuación. Execútanse con: npm test

import { describe, expect, it } from 'vitest';               // funcións para escribir probas
import { puntuar, type Sinais } from '@/analise/puntuacion';  // función que se proba


// Páxina sen ningunha sinal. Cada caso cambia só o que necesita.
const SEN_SINAIS: Sinais =
{
  palabrasDominio: [],
  dominioEspello: false,
  vocabularioForte: [],
  vocabularioDebil: [],
  botonsFortes: [],
  botonsDebiles: [],
  nomesInternos: [],
  cotasConClic: 0,
  noticia: false,
};


const CASOS =
[
  {
    motivo: 'unha páxina sen sinais non se bloquea',
    sinais: { ...SEN_SINAIS },
    esperado: { tema: 0, funcionalidade: 0, bloquear: false },
  },
  {
    motivo: 'tema forte e funcionalidade débil: bloquéase (casino sen deportes)',
    sinais: { ...SEN_SINAIS, vocabularioForte: ['giros gratis'], botonsDebiles: ['jugar'] },
    esperado: { tema: 2, funcionalidade: 1, bloquear: true },
  },
  {
    motivo: 'tema débil e funcionalidade forte: bloquéase',
    sinais: { ...SEN_SINAIS, vocabularioDebil: ['casino'], botonsFortes: ['apuesta ahora'] },
    esperado: { tema: 1, funcionalidade: 2, bloquear: true },
  },
  {
    motivo: 'tema débil e funcionalidade débil: non se bloquea (web de videoxogos)',
    sinais: { ...SEN_SINAIS, vocabularioDebil: ['casino'], nomesInternos: ['slots'] },
    esperado: { tema: 1, funcionalidade: 1, bloquear: false },
  },
  {
    motivo: 'só tema, aínda que sexa forte: non se bloquea (buscador)',
    sinais: { ...SEN_SINAIS, vocabularioForte: ['bono de bienvenida'], vocabularioDebil: ['casino'] },
    esperado: { tema: 2, funcionalidade: 0, bloquear: false },
  },
  {
    motivo: 'a URL soa nunca bloquea',
    sinais: { ...SEN_SINAIS, palabrasDominio: ['casino'], dominioEspello: true },
    esperado: { tema: 2, funcionalidade: 0, bloquear: false },
  },
  {
    motivo: 'o dominio espello é tema forte',
    sinais: { ...SEN_SINAIS, dominioEspello: true, botonsDebiles: ['spin'] },
    esperado: { tema: 2, funcionalidade: 1, bloquear: true },
  },
  {
    motivo: 'a palabra no dominio é tema débil',
    sinais: { ...SEN_SINAIS, palabrasDominio: ['bet'], botonsDebiles: ['spin'] },
    esperado: { tema: 1, funcionalidade: 1, bloquear: false },
  },
  {
    motivo: 'moitas sinais débiles valen o mesmo ca unha',
    sinais: { ...SEN_SINAIS, vocabularioDebil: ['casino', 'slots', 'ruleta', 'poker'], nomesInternos: ['bet', 'bonus'] },
    esperado: { tema: 1, funcionalidade: 1, bloquear: false },
  },
  {
    motivo: '4 cotas con clic non contan (reprodutor de vídeo, banca)',
    sinais: { ...SEN_SINAIS, vocabularioForte: ['giros gratis'], cotasConClic: 4 },
    esperado: { tema: 2, funcionalidade: 0, bloquear: false },
  },
  {
    motivo: '5 cotas con clic son funcionalidade forte',
    sinais: { ...SEN_SINAIS, vocabularioDebil: ['casino'], cotasConClic: 5 },
    esperado: { tema: 1, funcionalidade: 2, bloquear: true },
  },
  {
    motivo: 'nunha noticia baixa a funcionalidade: non se bloquea',
    sinais: { ...SEN_SINAIS, vocabularioForte: ['bono de bienvenida'], nomesInternos: ['bet'], noticia: true },
    esperado: { tema: 2, funcionalidade: 0, bloquear: false },
  },
  {
    motivo: 'un casino que se declara noticia segue bloqueándose se ten cotas',
    sinais: { ...SEN_SINAIS, vocabularioForte: ['giros gratis'], cotasConClic: 20, noticia: true },
    esperado: { tema: 2, funcionalidade: 1, bloquear: true },
  },
];

// describe, it e expect veñen de Vitest (importados arriba):
//   - describe agrupa as probas baixo un nome («puntuar»), que é o que
//     aparece ao executar npm test
//   - it define unha proba: o seu nome (o motivo do caso) e o que fai
//   - expect(...).toEqual(...) compara o resultado co esperado: se non
//     coinciden, a proba falla e npm test indica cal
// O bucle crea unha proba por cada caso da lista CASOS.
describe('puntuar', () =>
{
  for (const caso of CASOS)
  {
    it(caso.motivo, () =>
    {
      const resultado = puntuar(caso.sinais);

      expect(resultado).toEqual(caso.esperado);
    });
  }
});
