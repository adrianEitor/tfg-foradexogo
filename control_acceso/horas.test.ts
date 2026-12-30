// Probas das horas escritas para a persona. Execútanse con: npm test

import { describe, expect, it } from 'vitest';       // funcións para escribir probas
import { textoHora, textoData } from '@/control_acceso/horas';  // funcións que se proban


// Hora fixa para as probas: venres 11 de decembro de 2026, ás 18:00.
// new Date(ano, mes, día…) usa a zona horaria local, a mesma ca
// textoHora, así que as probas valen en calquera zona. Os meses contan
// desde 0: 11 é decembro.
const AGORA = new Date(2026, 11, 11, 18, 0).getTime();


// Cada caso: a hora que se escribe, o texto esperado e por que
const CASOS =
[
  {
    motivo: 'unha hora de hoxe leva só «ás»',
    hora: new Date(2026, 11, 11, 23, 50).getTime(),
    esperado: 'ás 23:50',
  },
  {
    motivo: 'a mesma hora ca agora é de hoxe',
    hora: AGORA,
    esperado: 'ás 18:00',
  },
  {
    motivo: 'a medianoite seguinte xa é mañá',
    hora: new Date(2026, 11, 12, 0, 0).getTime(),
    esperado: 'mañá ás 00:00',
  },
  {
    motivo: 'unha hora de mañá leva «mañá ás»',
    hora: new Date(2026, 11, 12, 0, 5).getTime(),
    esperado: 'mañá ás 00:05',
  },
  {
    motivo: 'a espera máis longa (24 horas) e unha pausa de 1 hora chegan a pasado mañá',
    hora: new Date(2026, 11, 13, 0, 5).getTime(),
    esperado: 'pasado mañá ás 00:05',
  },
];


describe('textoHora', () =>
{
  for (const caso of CASOS)
  {
    it(caso.motivo, () =>
    {
      expect(textoHora(caso.hora, AGORA)).toBe(caso.esperado);
    });
  }
});


describe('textoData', () =>
{
  it('escribe o día, o mes e o ano', () =>
  {
    expect(textoData(new Date(2026, 11, 30, 18, 0).getTime())).toBe('30/12/2026');
  });

  it('xaneiro é o mes 1', () =>
  {
    expect(textoData(new Date(2027, 0, 5, 0, 0).getTime())).toBe('5/1/2027');
  });
});
