// Probas das horas escritas para a persona. Execútanse con: npm test

import { describe, expect, it } from 'vitest';       // funcións para escribir probas
import { textoHora } from '@/control_acceso/horas';  // función que se proba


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
