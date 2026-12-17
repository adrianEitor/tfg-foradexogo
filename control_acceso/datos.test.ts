// Probas dos datos gardados do control de acceso. Execútanse con: npm test
//
// As probas execútanse sen Chrome: WXT cambia browser por un navegador
// simulado que garda os datos en memoria. Antes de cada proba
// baléirase, como se a extensión acabase de instalarse.
//
// Nas probas, import.meta.env.DEV é true: as esperas son as de proba,
// en minutos (1, 2 e 3).

import { beforeEach, describe, expect, it } from 'vitest';   // funcións para escribir probas
import { fakeBrowser } from 'wxt/testing/fake-browser';      // navegador simulado
import
{
  lerDatos,
  lerPersoa,
  gardarPersoa,
  gardarUltimoPaso,
  borrarPersoa,
} from '@/control_acceso/datos';                             // funcións que se proban
import { pasoDe } from '@/control_acceso/totp';              // paso dunha hora


const MINUTO = 60 * 1000;

// Clave válida: a dos exemplos dos RFC 4226 e 6238
const CLAVE = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';

// Hora fixa e o seu paso: venres 11 de decembro de 2026, ás 18:00 (UTC)
const AGORA = Date.UTC(2026, 11, 11, 18, 0);
const PASO = pasoDe(AGORA);


// Baleirar o almacenamento antes de cada proba
beforeEach(() =>
{
  fakeBrowser.reset();
});


// Cada caso: o que hai gardado como clave, o que se espera e por que
const CASOS_CLAVE =
[
  {
    motivo: '32 caracteres do alfabeto: válida',
    gardado: CLAVE,
    estado: 'valida',
    clave: CLAVE,
  },
  {
    motivo: 'un número: inválida',
    gardado: 12345,
    estado: 'invalida',
    clave: null,
  },
  {
    motivo: 'un texto calquera: inválida',
    gardado: 'hola',
    estado: 'invalida',
    clave: null,
  },
  {
    motivo: 'cortada, con só 10 letras: inválida',
    gardado: 'ABCDEFGHIJ',
    estado: 'invalida',
    clave: null,
  },
];


// Estado da clave: non hai nada, vale ou hai algo raro
describe('lerPersoa: a clave', () =>
{
  it('sen nada gardado: non hai persoa', async () =>
  {
    const persoa = await lerPersoa();

    expect(persoa).toEqual({ estadoClave: 'ningunha', clave: null, ultimoPaso: null });
  });

  for (const caso of CASOS_CLAVE)
  {
    it(caso.motivo, async () =>
    {
      await fakeBrowser.storage.local.set({ clave: caso.gardado });

      const persoa = await lerPersoa();

      expect(persoa.estadoClave).toBe(caso.estado);
      expect(persoa.clave).toBe(caso.clave);
    });
  }
});


// Cada caso: o que hai gardado como último paso e o que se espera
const CASOS_PASO =
[
  {
    motivo: 'un paso normal: vale tal cal',
    gardado: PASO,
    esperado: PASO,
  },
  {
    motivo: 'negativo: coma se non se usase ningún',
    gardado: -5,
    esperado: null,
  },
  {
    motivo: 'con decimais: coma se non se usase ningún',
    gardado: 3.7,
    esperado: null,
  },
  {
    motivo: 'un texto: coma se non se usase ningún',
    gardado: '123',
    esperado: null,
  },
];


// Último paso usado
describe('lerPersoa: o último paso', () =>
{
  for (const caso of CASOS_PASO)
  {
    it(caso.motivo, async () =>
    {
      await fakeBrowser.storage.local.set({ clave: CLAVE, ultimoPaso: caso.gardado });

      const persoa = await lerPersoa();

      expect(persoa.ultimoPaso).toBe(caso.esperado);
    });
  }
});


// O que se garda lese igual, e borrar só borra a persoa
describe('gardar e borrar a persoa', () =>
{
  it('o que garda gardarPersoa lese igual', async () =>
  {
    await gardarPersoa(CLAVE, PASO);

    const persoa = await lerPersoa();

    expect(persoa).toEqual({ estadoClave: 'valida', clave: CLAVE, ultimoPaso: PASO });
  });

  it('gardarUltimoPaso cambia o paso e deixa a clave', async () =>
  {
    await gardarPersoa(CLAVE, PASO);
    await gardarUltimoPaso(PASO + 1);

    const persoa = await lerPersoa();

    expect(persoa).toEqual({ estadoClave: 'valida', clave: CLAVE, ultimoPaso: PASO + 1 });
  });

  it('borrarPersoa borra a persoa sen tocar a espera nin a pausa', async () =>
  {
    const outros =
    {
      espera: 2 * MINUTO,
      pausaDesde: AGORA,
      pausaAta: AGORA + MINUTO,
    };

    await fakeBrowser.storage.local.set(outros);
    await gardarPersoa(CLAVE, PASO);

    await borrarPersoa();

    const persoa = await lerPersoa();
    const datos = await lerDatos();

    expect(persoa).toEqual({ estadoClave: 'ningunha', clave: null, ultimoPaso: null });
    expect(datos).toEqual(outros);
  });
});


// Cada caso: a espera gardada e a que se espera (en proba: 1, 2 ou 3 minutos)
const CASOS_ESPERA =
[
  {
    motivo: 'unha das opcións: vale tal cal',
    gardado: 2 * MINUTO,
    esperado: 2 * MINUTO,
  },
  {
    motivo: 'un texto: a máis longa',
    gardado: 'hola',
    esperado: 3 * MINUTO,
  },
  {
    motivo: 'unha duración que non é ningunha opción (5 segundos): a máis longa',
    gardado: 5000,
    esperado: 3 * MINUTO,
  },
];


// Espera: sen nada, a máis curta; se é rara, a máis longa
describe('lerDatos: a espera', () =>
{
  it('sen nada gardado: a máis curta, a de defecto', async () =>
  {
    const datos = await lerDatos();

    expect(datos.espera).toBe(MINUTO);
  });

  for (const caso of CASOS_ESPERA)
  {
    it(caso.motivo, async () =>
    {
      await fakeBrowser.storage.local.set({ espera: caso.gardado });

      const datos = await lerDatos();

      expect(datos.espera).toBe(caso.esperado);
    });
  }
});
