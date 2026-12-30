// Service worker da extensión: o único que cambia as regras de bloqueo,
// segundo o estado do control de acceso e os axustes do bloqueo.
//
// Non garda o estado: cada vez que algo pode cambiar, le os datos, calcula
// o estado coa hora actual e aplícao. Faino:
//   - cada vez que arranca o service worker
//   - ao instalar ou actualizar a extensión (en cada actualización,
//     Chrome volve activar as regras como di o manifesto)
//   - ao abrir o navegador (as alarmas poden perderse ao pechalo)
//   - cando salta a alarma do próximo cambio (empeza ou acaba a pausa)
//   - cando a páxina de opcións garda algo (os totais do rexistro non
//     contan: non cambian o que se bloquea)
//
// Se a protección aumenta, recarga as pestanas abertas, para que o bloqueo
// chegue tamén ao que xa estaba aberto. Pasa en dous casos:
//   - actívanse regras que estaban desactivadas (rematou unha pausa ou
//     activouse unha lista)
//   - os axustes novos protexen máis (quitouse unha web permitida,
//     activouse a análise do contido ou aumentouse o nivel de detección)

import type { Browser } from 'wxt/browser';                                 // tipo dun cambio gardado
import { calcularEstado, proximoCambio } from '@/control_acceso/estado';   // regras do estado
import { lerDatos, borrarPausa } from '@/control_acceso/datos';             // datos gardados
import
{
  idsParaRecargar,
  seActivaAlgunGrupo,
  protexenMaisSenContarListas,
} from '@/control_acceso/recarga';                                          // que pestanas recargar e cando
import { decidirGrupos, regrasDinamicas } from '@/control_acceso/regras';  // que regras debe haber
import { comprobarAxustes } from '@/control_acceso/axustes';                // comprobar os axustes dun cambio
import type { Axustes } from '@/control_acceso/axustes';
import { iniciarRexistro } from '@/control_acceso/rexistro';               // empezar a contar bloqueos e pausas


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
 * Pon as regras dinámicas que debe haber (a das webs permitidas).
 *
 * Quita as que hai e pon as novas nunha soa chamada: Chrome fai as dúas
 * cousas ou ningunha. Se falla, só se apunta: as listas teñen que
 * aplicarse igual.
 *
 * @param axustes - axustes do que se bloquea
 */
async function aplicarRegrasDinamicas(axustes: Axustes): Promise<void>
{
  try
  {
    const actuais = await browser.declarativeNetRequest.getDynamicRules();
    const idsActuais: number[] = [];

    for (const regra of actuais)
    {
      idsActuais.push(regra.id);
    }

    const cambio =
    {
      removeRuleIds: idsActuais,
      addRules: regrasDinamicas(axustes),
    };

    await browser.declarativeNetRequest.updateDynamicRules(cambio);
  }
  catch (erro)
  {
    console.error('[ForaDeXogo] Non se puideron cambiar as webs permitidas:', erro);
  }
}


/**
 * Recarga as pestanas que teñen unha web aberta, para que as regras e a
 * análise do contido actúen tamén sobre o que xa estaba aberto.
 *
 * @returns cantas pestanas se recargaron sen erro
 */
async function recargarPestanas(): Promise<number>
{
  // Todas as pestanas, de todas as fiestras, e as que hai que recargar
  const pestanas = await browser.tabs.query({});
  const ids = idsParaRecargar(pestanas);
  let recargadas = 0;

  // Unha a unha, cada unha co seu try: se falla unha (por exemplo,
  // porque se pechou entre tanto), as demais recárganse igual
  for (const id of ids)
  {
    try
    {
      await browser.tabs.reload(id);
      recargadas = recargadas + 1;
    }
    catch (erro)
    {
      console.error('[ForaDeXogo] Non se puido recargar a pestana ' + id + ':', erro);
    }
  }

  return recargadas;
}


/**
 * Le os datos, calcula o estado coa hora actual e aplícao: regras de
 * bloqueo, alarma do próximo cambio e limpeza das pausas acabadas.
 *
 * @param motivo - que fixo que se executase, para a consola
 * @param recargarPolosAxustes - se hai que recargar polos axustes que se acaban de
 *   gardar
 */
async function aplicarEstado(motivo: string, recargarPolosAxustes: boolean): Promise<void>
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

  // 3. Webs permitidas. Van antes ca as listas: así, ao rematar unha
  //    pausa, non se bloquean nin un momento.
  await aplicarRegrasDinamicas(datos.axustes);

  // 4. Listas de bloqueo. Antes de cambialas, mirar cales estaban
  //    activas, para saber despois se se activou algunha.
  const grupos = gruposDeRegras();
  const activosAntes = await browser.declarativeNetRequest.getEnabledRulesets();
  const decision = decidirGrupos(grupos, datos.axustes, estado);

  const cambioListas =
  {
    enableRulesetIds: decision.activar,
    disableRulesetIds: decision.desactivar,
  };

  await browser.declarativeNetRequest.updateEnabledRulesets(cambioListas);

  // 5. Alarma para o próximo cambio. Crear unha alarma co mesmo nome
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

  // 6. Se a protección aumentou, recargar as pestanas. Vai despois de
  //    cambiar as regras, para que a recarga xa atope as novas. En pausa
  //    non se recarga: farase cando remate.
  let recargar = seActivaAlgunGrupo(activosAntes, decision.activar);

  if (recargarPolosAxustes && estado !== 'enPausa')
  {
    recargar = true;
  }

  let recargadas = 0;

  if (recargar)
  {
    recargadas = await recargarPestanas();
  }

  // 7. Só en modo desenvolvemento (npm run build:dev): mostrar o
  //    resultado na consola do service worker
  if (import.meta.env.DEV)
  {
    let texto = 'ningún';

    if (cambio !== null)
    {
      texto = new Date(cambio).toLocaleTimeString('gl', { hourCycle: 'h23' });
    }

    console.log('[ForaDeXogo] motivo: ' + motivo + ', estado: ' + estado + ', próximo cambio: ' + texto + ', pestanas recargadas: ' + recargadas);
  }
}


/**
 * Executa aplicarEstado cando remate a execución anterior, para que
 * nunca haxa dúas á vez. Se se solapasen, unha que leu os datos antes
 * podería rematar despois e deixar as regras como estaban antes do
 * último cambio.
 *
 * @param motivo - que fixo que se executase, para a consola
 * @param recargarPolosAxustes - se hai que recargar polos axustes que se acaban de
 *   gardar
 */
function aplicarEnOrde(motivo: string, recargarPolosAxustes: boolean): void
{
  // then: empeza cando remata a anterior. Vai dentro dunha función
  // para poder pasarlle os parámetros.
  const seguinte = cola.then(() =>
  {
    return aplicarEstado(motivo, recargarPolosAxustes);
  });

  // catch: se falla, apuntalo e deixar a cola lista para a seguinte
  cola = seguinte.catch((erro) =>
  {
    console.error('[ForaDeXogo] Non se puido aplicar o estado:', erro);
  });
}


/**
 * Di se hai que recargar as pestanas polos axustes que se acaban de gardar.
 *
 * @param cambio - os axustes de antes e os de agora, ou undefined se o que
 *   se gardou foi outro dato
 */
function haiQueRecargarPolosAxustes(cambio: Browser.storage.StorageChange | undefined): boolean
{
  if (cambio === undefined)
  {
    return false;
  }

  const antes = comprobarAxustes(cambio.oldValue);
  const despois = comprobarAxustes(cambio.newValue);

  return protexenMaisSenContarListas(antes, despois);
}


// Punto de entrada. Os avisos rexístranse nada máis empezar: Chrome
// esperta o service worker para cada aviso e só llo entrega se o
// escoitador xa está rexistrado.
export default defineBackground(() =>
{
  // Cada vez que arranca o service worker, polo motivo que sexa: por se
  // unha alarma se perdeu (por exemplo, coa extensión desactivada)
  aplicarEnOrde('arranque', false);

  // Ao instalar ou actualizar a extensión
  browser.runtime.onInstalled.addListener((detalles) =>
  {
    aplicarEnOrde('instalación ou actualización', false);

    // Empezar a contar. Se xa había un rexistro, queda igual.
    iniciarRexistro();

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
    aplicarEnOrde('apertura do navegador', false);
  });

  // Cando salta a alarma do próximo cambio
  browser.alarms.onAlarm.addListener((alarma) =>
  {
    if (alarma.name === ALARMA)
    {
      aplicarEnOrde('alarma', false);
    }
  });

  // Cando se garda algo en storage.local
  browser.storage.onChanged.addListener((cambios, zona) =>
  {
    // O rexistro gárdase sempre só e non cambia o que se bloquea
    if (cambios.rexistro !== undefined)
    {
      return;
    }

    if (zona === 'local')
    {
      const recargarPolosAxustes = haiQueRecargarPolosAxustes(cambios.axustes);

      aplicarEnOrde('cambio gardado', recargarPolosAxustes);
    }
  });
});
