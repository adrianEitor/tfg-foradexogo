// Probas do límite de intentos. Execútanse con: npm test

import { describe, expect, it } from 'vitest';       // funcións para escribir probas
import
{
  MAXIMO_FALLOS,
  estaBloqueado,
  anotarFallo,
} from '@/control_acceso/intentos';                  // funcións que se proban
import type { Intentos } from '@/control_acceso/intentos';


// Unidades de tempo, en milisegundos
const MINUTO = 60 * 1000;
const DIA = 24 * 60 * MINUTO;

// Tempo que se deixan de aceptar códigos nas probas
const BLOQUEO = 5 * MINUTO;

// Hora fixa para as probas: venres 18 de decembro de 2026, ás 18:00 (UTC).
// En Date.UTC os meses contan desde 0: 11 é decembro.
const AGORA = Date.UTC(2026, 11, 18, 18, 0);


// Cada caso: a hora gardada do bloqueo, se agora está bloqueado e por que
const CASOS_BLOQUEADO =
[
  {
    motivo: 'sen bloqueo gardado, acéptanse códigos',
    bloqueadoAta: null,
    esperado: false,
  },
  {
    motivo: 'antes da hora do bloqueo, non se aceptan',
    bloqueadoAta: AGORA + MINUTO,
    esperado: true,
  },
  {
    motivo: 'xusto á hora do bloqueo xa se aceptan',
    bloqueadoAta: AGORA,
    esperado: false,
  },
  {
    motivo: 'cun bloqueo xa pasado, acéptanse',
    bloqueadoAta: AGORA - MINUTO,
    esperado: false,
  },
];


// Unha proba por caso: Vitest mostra o motivo con ✓ ou ✗
describe('estaBloqueado', () =>
{
  for (const caso of CASOS_BLOQUEADO)
  {
    it(caso.motivo, () =>
    {
      const resultado = estaBloqueado(caso.bloqueadoAta, AGORA);

      expect(resultado).toBe(caso.esperado);
    });
  }
});


describe('anotarFallo', () =>
{
  it('o primeiro fallo só suma un', () =>
  {
    const resultado = anotarFallo({ fallos: 0, bloqueadoAta: null }, BLOQUEO, AGORA);

    expect(resultado).toEqual({ fallos: 1, bloqueadoAta: null });
  });

  it('antes do máximo, conserva a hora dun bloqueo anterior', () =>
  {
    const anterior = AGORA - DIA;

    const resultado = anotarFallo({ fallos: 2, bloqueadoAta: anterior }, BLOQUEO, AGORA);

    expect(resultado).toEqual({ fallos: 3, bloqueadoAta: anterior });
  });

  it('o fallo que chega ao máximo bloquea e pon os fallos a 0', () =>
  {
    const resultado = anotarFallo({ fallos: MAXIMO_FALLOS - 1, bloqueadoAta: null }, BLOQUEO, AGORA);

    expect(resultado).toEqual({ fallos: 0, bloqueadoAta: AGORA + BLOQUEO });
  });

  it('dato raro: con máis fallos gardados que o máximo, bloquea', () =>
  {
    const resultado = anotarFallo({ fallos: MAXIMO_FALLOS + 2, bloqueadoAta: null }, BLOQUEO, AGORA);

    expect(resultado).toEqual({ fallos: 0, bloqueadoAta: AGORA + BLOQUEO });
  });
});


// O percorrido completo, coma na páxina de opcións: fallar ata o
// bloqueo, agardar a que pase e volver fallar
describe('fallos seguidos', () =>
{
  it('bloquea ao quinto fallo, non antes, e volve aceptar ao pasar o tempo', () =>
  {
    let intentos: Intentos = { fallos: 0, bloqueadoAta: null };

    // Os catro primeiros fallos non bloquean
    for (let i = 1; i < MAXIMO_FALLOS; i++)
    {
      intentos = anotarFallo(intentos, BLOQUEO, AGORA);

      expect(estaBloqueado(intentos.bloqueadoAta, AGORA)).toBe(false);
    }

    // O quinto si
    intentos = anotarFallo(intentos, BLOQUEO, AGORA);

    expect(estaBloqueado(intentos.bloqueadoAta, AGORA)).toBe(true);
    expect(estaBloqueado(intentos.bloqueadoAta, AGORA + BLOQUEO - 1)).toBe(true);

    // Ao pasar o tempo acéptanse de novo, e un fallo máis non volve
    // bloquear: a conta empezou de novo
    const despois = AGORA + BLOQUEO;

    expect(estaBloqueado(intentos.bloqueadoAta, despois)).toBe(false);

    intentos = anotarFallo(intentos, BLOQUEO, despois);

    expect(intentos.fallos).toBe(1);
    expect(estaBloqueado(intentos.bloqueadoAta, despois)).toBe(false);
  });
});
