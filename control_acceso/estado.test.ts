// Probas das regras do control de acceso. Execútanse con: npm test

import { describe, expect, it } from 'vitest';       // funcións para escribir probas
import
{
  calcularEstado,
  proximoCambio,
  calcularPausa,
  podeCambiarEspera,
} from '@/control_acceso/estado';                    // funcións que se proban
import type { Estado } from '@/control_acceso/estado';


// Unidades de tempo, en milisegundos
const MINUTO = 60 * 1000;
const HORA = 60 * MINUTO;

// Hora fixa para as probas: venres 11 de decembro de 2026, ás 18:00 (UTC).
// En Date.UTC os meses contan desde 0: 11 é decembro.
const AGORA = Date.UTC(2026, 11, 11, 18, 0);


// Cada caso: as horas da pausa gardada, o estado esperado ás 18:00 e por que
const CASOS_ESTADO =
[
  {
    motivo: 'sen pausa gardada, a protección está activa',
    desde: null,
    ata: null,
    esperado: 'activa',
  },
  {
    motivo: 'antes do inicio, a pausa está pedida',
    desde: AGORA + HORA,
    ata: AGORA + HORA + 15 * MINUTO,
    esperado: 'pausaPedida',
  },
  {
    motivo: 'xusto á hora de inicio xa está en pausa',
    desde: AGORA,
    ata: AGORA + 15 * MINUTO,
    esperado: 'enPausa',
  },
  {
    motivo: 'no medio da pausa está en pausa',
    desde: AGORA - 5 * MINUTO,
    ata: AGORA + 10 * MINUTO,
    esperado: 'enPausa',
  },
  {
    motivo: 'xusto á hora de final xa está activa',
    desde: AGORA - 15 * MINUTO,
    ata: AGORA,
    esperado: 'activa',
  },
  {
    motivo: 'despois do final volve estar activa',
    desde: AGORA - 2 * HORA,
    ata: AGORA - HORA,
    esperado: 'activa',
  },
  {
    motivo: 'dato raro: só a hora de inicio',
    desde: AGORA - 5 * MINUTO,
    ata: null,
    esperado: 'activa',
  },
  {
    motivo: 'dato raro: só a hora de final',
    desde: null,
    ata: AGORA + 10 * MINUTO,
    esperado: 'activa',
  },
  {
    motivo: 'dato raro: o inicio despois do final',
    desde: AGORA + 10 * MINUTO,
    ata: AGORA + 5 * MINUTO,
    esperado: 'activa',
  },
  {
    motivo: 'dato raro: o inicio igual ao final',
    desde: AGORA + 10 * MINUTO,
    ata: AGORA + 10 * MINUTO,
    esperado: 'activa',
  },
  {
    motivo: 'dato raro: unha hora que non é un número (NaN)',
    desde: NaN,
    ata: AGORA + 10 * MINUTO,
    esperado: 'activa',
  },
  {
    motivo: 'dato raro: unha pausa sen final (Infinity)',
    desde: AGORA - 5 * MINUTO,
    ata: Infinity,
    esperado: 'activa',
  },
];


// Unha proba por caso: Vitest mostra o motivo con ✓ ou ✗
describe('calcularEstado', () =>
{
  for (const caso of CASOS_ESTADO)
  {
    it(caso.motivo, () =>
    {
      const resultado = calcularEstado(caso.desde, caso.ata, AGORA);

      expect(resultado).toBe(caso.esperado);
    });
  }
});


// Cada caso: as horas da pausa gardada, a hora do próximo cambio e por que
const CASOS_CAMBIO =
[
  {
    motivo: 'pausa pedida: cambia cando empeza',
    desde: AGORA + HORA,
    ata: AGORA + HORA + 15 * MINUTO,
    esperado: AGORA + HORA,
  },
  {
    motivo: 'en pausa: cambia cando acaba',
    desde: AGORA - 5 * MINUTO,
    ata: AGORA + 10 * MINUTO,
    esperado: AGORA + 10 * MINUTO,
  },
  {
    motivo: 'sen pausa: non hai cambio previsto',
    desde: null,
    ata: null,
    esperado: null,
  },
  {
    motivo: 'pausa acabada: non hai cambio previsto',
    desde: AGORA - 2 * HORA,
    ata: AGORA - HORA,
    esperado: null,
  },
];


// Unha proba por caso, coma nas anteriores
describe('proximoCambio', () =>
{
  for (const caso of CASOS_CAMBIO)
  {
    it(caso.motivo, () =>
    {
      const resultado = proximoCambio(caso.desde, caso.ata, AGORA);

      expect(resultado).toBe(caso.esperado);
    });
  }
});


// Unha pausa de 15 minutos cunha espera de 1 hora, sen e con persoa
describe('calcularPausa', () =>
{
  it('sen persoa, empeza ao acabar a espera', () =>
  {
    const pausa = calcularPausa(HORA, 15 * MINUTO, false, AGORA);

    expect(pausa.desde).toBe(AGORA + HORA);
    expect(pausa.ata).toBe(AGORA + HORA + 15 * MINUTO);
  });

  it('con persoa, empeza xa e a espera non conta', () =>
  {
    const pausa = calcularPausa(HORA, 15 * MINUTO, true, AGORA);

    expect(pausa.desde).toBe(AGORA);
    expect(pausa.ata).toBe(AGORA + 15 * MINUTO);
  });
});


// Cada caso: un estado da protección e se nel se pode baixar a espera
const CASOS_ESPERA: { estado: Estado; podeBaixar: boolean }[] =
[
  { estado: 'activa', podeBaixar: false },
  { estado: 'pausaPedida', podeBaixar: false },
  { estado: 'enPausa', podeBaixar: true },
];


// En cada estado: subir a espera, deixala igual e baixala
describe('podeCambiarEspera', () =>
{
  for (const caso of CASOS_ESPERA)
  {
    it(caso.estado + ': subir a espera permítese', () =>
    {
      const resultado = podeCambiarEspera(HORA, 12 * HORA, caso.estado);

      expect(resultado).toBe(true);
    });

    it(caso.estado + ': deixala igual permítese', () =>
    {
      const resultado = podeCambiarEspera(12 * HORA, 12 * HORA, caso.estado);

      expect(resultado).toBe(true);
    });

    it(caso.estado + ': baixala só se permite en pausa', () =>
    {
      const resultado = podeCambiarEspera(24 * HORA, HORA, caso.estado);

      expect(resultado).toBe(caso.podeBaixar);
    });
  }
});
