// Popup: mostra o estado da protección e leva á páxina de opcións.
//
// Só le os datos: os cambios fanse na páxina de opcións.

import { calcularEstado, proximoCambio } from '@/control_acceso/estado';  // regras do control de acceso
import { lerDatos } from '@/control_acceso/datos';        // datos gardados
import { textoHora } from '@/control_acceso/horas';       // horas escritas para a persona


// Marxe ao programar o repintado do próximo cambio, para chegar xusto
// despois da hora e non xusto antes
const MARXE_MS = 200;

// Temporizador do repintado no próximo cambio de estado
let temporizador: number | null = null;


/**
 * Busca un elemento do popup polo seu id. Se non existe, o HTML e este
 * código non coinciden: devolve un erro claro.
 */
function elemento(id: string): HTMLElement
{
  const atopado = document.getElementById(id);

  if (atopado === null)
  {
    throw new Error(`Falta o elemento #${id} en popup.html`);
  }

  return atopado;
}


/**
 * Le os datos e escribe o estado: activa, con pausa pedida ou en pausa
 */
async function pintar(): Promise<void>
{
  const datos = await lerDatos();
  const agora = Date.now();
  const estado = calcularEstado(datos.pausaDesde, datos.pausaAta, agora);

  // Texto de cada estado. Coa pausa pedida, a protección segue activa.
  let titulo = 'Protección activa';
  let detalle = '';

  if (estado === 'pausaPedida' && datos.pausaDesde !== null)
  {
    detalle = 'Pediches unha pausa: empezará ' + textoHora(datos.pausaDesde, agora) + '.';
  }

  if (estado === 'enPausa' && datos.pausaAta !== null)
  {
    titulo = 'Protección en pausa';
    detalle = 'Remata ' + textoHora(datos.pausaAta, agora) + '. Ao rematar, recárganse as pestanas abertas.';
  }

  // Escribir o estado e mostralo. A clase en-pausa cambia a cor do punto.
  elemento('estado-titulo').textContent = titulo;
  elemento('estado-detalle').textContent = detalle;
  elemento('estado-detalle').hidden = detalle === '';
  elemento('estado').classList.toggle('en-pausa', estado === 'enPausa');
  elemento('estado').hidden = false;

  // Repintar cando o estado cambie só (empeza ou acaba a pausa). O
  // inicio da pausa non escribe nada no almacenamento, así que ningún
  // aviso de cambio o anunciaría.
  if (temporizador !== null)
  {
    clearTimeout(temporizador);
    temporizador = null;
  }

  const cambio = proximoCambio(datos.pausaDesde, datos.pausaAta, agora);

  if (cambio !== null)
  {
    temporizador = window.setTimeout(pintar, cambio - agora + MARXE_MS);
  }
}


/**
 * Arranque do popup: pinta o estado e conecta o botón das opcións
 */
function arrancar(): void
{
  // Abrir as opcións nunha pestana e pechar o popup
  elemento('abrir-opcions').addEventListener('click', () =>
  {
    browser.runtime.openOptionsPage();
    window.close();
  });

  // Repintar se os datos cambian co popup aberto (por exemplo, se a
  // pausa remata e o service worker borra as súas horas)
  browser.storage.onChanged.addListener((cambios, zona) =>
  {
    if (zona === 'local')
    {
      pintar();
    }
  });

  pintar();
}


arrancar();
