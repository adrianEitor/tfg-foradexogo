// Service worker da extensión: o único que activa e desactiva as regras
// de bloqueo segundo o estado do control de acceso.
//
// Non garda nada propio: cada vez que algo pode cambiar, le os datos,
// calcula o estado coa hora actual e aplícao. Faino:
//   - cada vez que arranca o service worker
//   - ao instalar ou actualizar a extensión (en cada actualización,
//     Chrome volve activar as regras como di o manifesto)
//   - ao abrir o navegador (as alarmas poden perderse ao pechalo)
//   - cando salta a alarma do próximo cambio (empeza ou acaba a pausa)
//   - cando a páxina de opcións garda algo

import { calcularEstado, proximoCambio } from '@/control_acceso/estado';   // regras do estado
import { lerDatos, borrarPausa } from '@/control_acceso/datos';             // datos gardados


// Nome da única alarma: a do próximo cambio de estado
const ALARMA = 'proximoCambio';

// Execucións de aplicarEstado pendentes, unha detrás doutra (ver
// aplicarEnOrde)
let cola: Promise<void> = Promise.resolve();


/**
 * Devolve os ids dos grupos de regras (rulesets) declarados no
 * manifesto, para non repetilos aquí: dgoj, hagezi e marcas.
 */
function gruposDeRegras(): string[]
{
  const manifesto = browser.runtime.getManifest();
  const ids: string[] = [];

  // Sen regras no manifesto, non hai nada que activar
  if (manifesto.declarative_net_request === undefined)
  {
    return ids;
  }

  for (const grupo of manifesto.declarative_net_request.rule_resources)
  {
    ids.push(grupo.id);
  }

  return ids;
}


/**
 * Le os datos, calcula o estado coa hora actual e aplícao: regras de
 * bloqueo, alarma do próximo cambio e limpeza das pausas acabadas.
 *
 * @param motivo - que fixo que se executase, para a consola
 */
async function aplicarEstado(motivo: string): Promise<void>
{
  // 1. Calcular o estado coa hora actual
  const datos = await lerDatos();
  const agora = Date.now();
  const estado = calcularEstado(datos.pausaDesde, datos.pausaAta, agora);

  // 2. Activa pero con horas gardadas: a pausa xa acabou (ou é un dato
  //    raro). Bórrase. Ese borrado volve chamar a esta función, que xa
  //    non atopará nada que borrar.
  if (estado === 'activa')
  {
    if (datos.pausaDesde !== null || datos.pausaAta !== null)
    {
      await borrarPausa();
    }
  }

  // 3. Regras de bloqueo: desactivadas só en pausa. Pedida a pausa,
  //    seguen activas ata que acabe a espera.
  const grupos = gruposDeRegras();

  if (estado === 'enPausa')
  {
    await browser.declarativeNetRequest.updateEnabledRulesets({ disableRulesetIds: grupos });
  }
  else
  {
    await browser.declarativeNetRequest.updateEnabledRulesets({ enableRulesetIds: grupos });
  }

  // 4. Alarma para o próximo cambio. Crear unha alarma co mesmo nome
  //    substitúe a anterior; sen cambio previsto, bórrase.
  const cambio = proximoCambio(datos.pausaDesde, datos.pausaAta, agora);

  if (cambio === null)
  {
    await browser.alarms.clear(ALARMA);
  }
  else
  {
    await browser.alarms.create(ALARMA, { when: cambio });
  }

  // 5. Só en modo desenvolvemento (npm run build:dev): mostrar o
  //    resultado na consola do service worker
  if (import.meta.env.DEV)
  {
    let texto = 'ningún';

    if (cambio !== null)
    {
      texto = new Date(cambio).toLocaleTimeString();
    }

    console.log('[ForaDeXogo] motivo: ' + motivo + ', estado: ' + estado + ', próximo cambio: ' + texto);
  }
}


/**
 * Executa aplicarEstado cando remate a execución anterior, para que
 * nunca haxa dúas á vez. Se se solapasen, unha que leu os datos antes
 * podería rematar despois e deixar as regras como estaban antes do
 * último cambio.
 *
 * @param motivo - que fixo que se executase, para a consola
 */
function aplicarEnOrde(motivo: string): void
{
  // then: empeza cando remata a anterior. Vai dentro dunha función
  // para poder pasarlle o motivo.
  const seguinte = cola.then(() =>
  {
    return aplicarEstado(motivo);
  });

  // catch: se falla, apuntalo e deixar a cola lista para a seguinte
  cola = seguinte.catch((erro) =>
  {
    console.error('[ForaDeXogo] Non se puido aplicar o estado:', erro);
  });
}


// Punto de entrada. Os avisos rexístranse nada máis empezar: Chrome
// esperta o service worker para cada aviso e só llo entrega se o
// escoitador xa está rexistrado.
export default defineBackground(() =>
{
  // Cada vez que arranca o service worker, polo motivo que sexa: por se
  // unha alarma se perdeu (por exemplo, coa extensión desactivada)
  aplicarEnOrde('arranque');

  // Ao instalar ou actualizar a extensión
  browser.runtime.onInstalled.addListener((detalles) =>
  {
    aplicarEnOrde('instalación ou actualización');

    // Só na primeira instalación: abrir as opcións, para que a persona
    // vexa que a protección xa está activa e como funciona
    if (detalles.reason === 'install')
    {
      browser.runtime.openOptionsPage();
    }
  });

  // Ao abrir o navegador
  browser.runtime.onStartup.addListener(() =>
  {
    aplicarEnOrde('apertura do navegador');
  });

  // Cando salta a alarma do próximo cambio
  browser.alarms.onAlarm.addListener((alarma) =>
  {
    if (alarma.name === ALARMA)
    {
      aplicarEnOrde('alarma');
    }
  });

  // Cando se garda algo en storage.local
  browser.storage.onChanged.addListener((cambios, zona) =>
  {
    if (zona === 'local')
    {
      aplicarEnOrde('cambio gardado');
    }
  });
});
