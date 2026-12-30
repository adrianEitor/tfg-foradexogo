// Probas do rexistro da actividade. Execútanse con: npm test
//
// WXT cambia browser por un navegador simulado que garda os datos en
// memoria. Antes de cada proba baléirase.

import { beforeEach, describe, expect, it } from 'vitest';   // funcións para escribir probas
import { fakeBrowser } from 'wxt/testing/fake-browser';      // navegador simulado
import
{
  comprobarRexistro,
  lerRexistro,
  iniciarRexistro,
  sumarBloqueo,
  sumarPausa,
} from '@/control_acceso/rexistro';                          // funcións que se proban


// Horas fixas: a actual e unha anterior
const AGORA = Date.UTC(2026, 11, 30, 18, 0);
const ANTES = Date.UTC(2026, 11, 1, 9, 0);


// Baleirar o almacenamento antes de cada proba
beforeEach(() =>
{
  fakeBrowser.reset();
});


// Cada caso: o que hai gardado, o que se espera e por que
const CASOS =
[
  {
    motivo: 'nunca se gardou: todo a 0, desde agora',
    gardado: undefined,
    esperado: { desde: AGORA, bloqueos: 0, pausas: 0 },
  },
  {
    motivo: 'null: todo a 0, desde agora',
    gardado: null,
    esperado: { desde: AGORA, bloqueos: 0, pausas: 0 },
  },
  {
    motivo: 'completo: queda igual',
    gardado: { desde: ANTES, bloqueos: 12, pausas: 3 },
    esperado: { desde: ANTES, bloqueos: 12, pausas: 3 },
  },
  {
    motivo: 'un total negativo: só ese queda a 0',
    gardado: { desde: ANTES, bloqueos: -1, pausas: 3 },
    esperado: { desde: ANTES, bloqueos: 0, pausas: 3 },
  },
  {
    motivo: 'un total con decimais e outro que é texto: os dous a 0',
    gardado: { desde: ANTES, bloqueos: 1.5, pausas: '3' },
    esperado: { desde: ANTES, bloqueos: 0, pausas: 0 },
  },
  {
    motivo: 'unha hora que non é un número: desde agora, cos mesmos totais',
    gardado: { desde: 'onte', bloqueos: 12, pausas: 3 },
    esperado: { desde: AGORA, bloqueos: 12, pausas: 3 },
  },
];


describe('comprobarRexistro', () =>
{
  for (const caso of CASOS)
  {
    it(caso.motivo, () =>
    {
      const rexistro = comprobarRexistro(caso.gardado, AGORA);

      expect(rexistro).toEqual(caso.esperado);
    });
  }
});


describe('sumar ao rexistro', () =>
{
  it('cada función suma só no seu total', async () =>
  {
    await sumarBloqueo();
    await sumarBloqueo();
    await sumarPausa();

    const rexistro = await lerRexistro();

    expect(rexistro.bloqueos).toBe(2);
    expect(rexistro.pausas).toBe(1);
  });

  it('dez bloqueos á vez cóntanse todos', async () =>
  {
    const sumas: Promise<void>[] = [];

    for (let i = 0; i < 10; i++)
    {
      sumas.push(sumarBloqueo());
    }

    await Promise.all(sumas);

    const rexistro = await lerRexistro();

    expect(rexistro.bloqueos).toBe(10);
  });

  it('iniciar sen rexistro garda a hora e os totais a 0', async () =>
  {
    await iniciarRexistro();

    const gardados = await fakeBrowser.storage.local.get('rexistro');

    expect(gardados.rexistro).toEqual({ desde: expect.any(Number), bloqueos: 0, pausas: 0 });
  });

  it('iniciar cun rexistro gardado non o cambia', async () =>
  {
    const rexistro = { desde: ANTES, bloqueos: 12, pausas: 3 };

    await fakeBrowser.storage.local.set({ rexistro: rexistro });
    await iniciarRexistro();

    const gardados = await fakeBrowser.storage.local.get('rexistro');

    expect(gardados.rexistro).toEqual(rexistro);
  });
});
