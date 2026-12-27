// Axustes do bloqueo na páxina de opcións: as webs permitidas, as listas e
// a análise do contido.
//
// Como no resto da páxina, aquí só se garda (datos.ts): ao cambiar os
// datos, main.ts volve pintar a páxina enteira e chama a
// pintarProteccion(). As regras aplícaas o service worker.

import { limparDominio, permitidaQueCobre } from '@/control_acceso/dominios';  // comprobar o que se escribe
import type { ErroDominio } from '@/control_acceso/dominios';
import { podeCambiarAxustes } from '@/control_acceso/axustes';  // que cambios se permiten
import type { Axustes } from '@/control_acceso/axustes';
import { calcularEstado } from '@/control_acceso/estado';       // estado da protección
import type { Estado } from '@/control_acceso/estado';
import { lerDatos, gardarAxustes } from '@/control_acceso/datos';  // datos gardados
import type { Datos } from '@/control_acceso/datos';
import
{
  elemento,
  campo,
  mostrar,
  mostrarErro,
  ocultarErro,
  desactivar,
  unhaCadaVez,
} from './elementos';                                           // buscar e cambiar elementos da páxina


// Mensaxe para cada motivo polo que non se acepta o que se escribiu
const ERROS_DOMINIO: Record<ErroDominio, string> =
{
  senTerminacion: 'Falta a terminación, por exemplo .es ou .com.',
  nonValida: 'Escribe unha web, por exemplo: exemplo.com.',
};

const ERRO_PAUSA_REMATADA = 'A pausa rematou: non se gardou.';

// Listas que teñen interruptor. Cada nome é o do seu campo en Axustes e,
// con «lista-» diante, o id do interruptor.
type Lista = 'hagezi' | 'marcas';

const LISTAS: Lista[] = ['hagezi', 'marcas'];

// Campos de Axustes que se cambian cun interruptor: os das listas e o da
// análise do contido
type AxusteConInterruptor = Lista | 'contido';

// Función de main.ts que le os datos e pinta a páxina enteira
let repintar: () => void = () => {};


/**
 * Garda uns axustes novos se se poden cambiar agora. Se non se pode, a
 * pausa rematou desde o último pintado: repíntase a páxina, que xa o
 * mostra.
 *
 * @param datos - datos gardados, acabados de ler
 * @param novos - axustes que se queren gardar
 * @returns se se gardaron
 */
async function cambiarAxustes(datos: Datos, novos: Axustes): Promise<boolean>
{
  const estado = calcularEstado(datos.pausaDesde, datos.pausaAta, Date.now());

  if (!podeCambiarAxustes(datos.axustes, novos, estado))
  {
    repintar();
    return false;
  }

  await gardarAxustes(novos);
  return true;
}


/**
 * Engade a web escrita ás permitidas, ou mostra por que non se pode
 */
async function permitirWeb(): Promise<void>
{
  ocultarErro('erro-web');

  // 1. Quedarse co dominio do que se escribiu
  const limpo = limparDominio(campo('web-nova').value);

  if (limpo.erro !== null)
  {
    mostrarErro('erro-web', ERROS_DOMINIO[limpo.erro]);
    return;
  }

  // Sen erro sempre hai dominio, pero o tipo admite null
  if (limpo.dominio === null)
  {
    return;
  }

  // 2. Ler os datos agora, non os do último pintado: outra pestana
  //    puido cambialos
  const datos = await lerDatos();
  const permitidas = datos.axustes.permitidas;

  // 3. Se xa está permitida, dicir cal a cobre: pode ser a web enteira
  //    da que esta é só unha parte
  const cobre = permitidaQueCobre(limpo.dominio, permitidas);

  if (cobre !== null)
  {
    mostrarErro('erro-web', 'Xa está permitida: ' + cobre + '.');
    return;
  }

  // 4. Gardar os mesmos axustes, coa web ao final da lista
  const novos: Axustes =
  {
    ...datos.axustes,
    permitidas: [...permitidas, limpo.dominio],
  };

  const gardouse = await cambiarAxustes(datos, novos);

  if (gardouse)
  {
    campo('web-nova').value = '';
  }
}


/**
 * Quita unha web das permitidas. Protexe máis, así que se pode facer
 * sempre.
 *
 * @param dominio - web que se quita
 */
async function quitarWeb(dominio: string): Promise<void>
{
  const datos = await lerDatos();

  // Quedarse con todas menos esa
  const permitidas: string[] = [];

  for (const permitida of datos.axustes.permitidas)
  {
    if (permitida !== dominio)
    {
      permitidas.push(permitida);
    }
  }

  const novos: Axustes =
  {
    ...datos.axustes,
    permitidas: permitidas,
  };

  await cambiarAxustes(datos, novos);
}


/**
 * Crea a fila dunha web permitida: o dominio e o botón de quitar
 */
function crearFilaWeb(dominio: string): HTMLLIElement
{
  const fila = document.createElement('li');
  fila.className = 'fila';

  const texto = document.createElement('span');
  texto.className = 'dominio';
  texto.textContent = dominio;

  // Todos os botóns din «Quitar»: aria-label dille a un lector de
  // pantalla que web quita cada un
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.className = 'secundario';
  boton.textContent = 'Quitar';
  boton.setAttribute('aria-label', 'Quitar ' + dominio);

  boton.addEventListener('click', () =>
  {
    unhaCadaVez(() => quitarWeb(dominio));
  });

  fila.append(texto, boton);

  return fila;
}


/**
 * Garda se unha lista ou a análise do contido quedan activadas ou
 * desactivadas
 *
 * @param axuste - axuste que se cambia
 * @param activado - como queda
 */
async function activarOuDesactivar(axuste: AxusteConInterruptor, activado: boolean): Promise<void>
{
  const datos = await lerDatos();

  // Copiar os axustes e cambiar só ese. Os de datos.axustes non se
  // tocan: cambiarAxustes() compara os de antes cos novos.
  const novos: Axustes = { ...datos.axustes };
  novos[axuste] = activado;

  await cambiarAxustes(datos, novos);
}


/**
 * Pinta un interruptor como di o seu axuste. Desactivalo protexe menos: só
 * se pode en pausa. Activalo pódese sempre.
 *
 * @param id - id do interruptor
 * @param activado - se o axuste está activado
 * @param enPausa - se a protección está en pausa
 */
function pintarInterruptor(id: string, activado: boolean, enPausa: boolean): void
{
  const interruptor = campo(id);

  interruptor.checked = activado;
  interruptor.disabled = activado && !enPausa;
}


/**
 * Pinta os interruptores das listas e a nota de debaixo
 */
function pintarListas(axustes: Axustes, enPausa: boolean): void
{
  let algunhaDesactivada = false;

  for (const lista of LISTAS)
  {
    const activada = axustes[lista];

    pintarInterruptor('lista-' + lista, activada, enPausa);

    if (!activada)
    {
      algunhaDesactivada = true;
    }
  }

  // A nota só se ve cando serve: se se pode desactivar unha lista ou xa
  // hai algunha desactivada
  mostrar('listas-nota', enPausa || algunhaDesactivada);

  // En pausa, activar unha lista non recarga nada ata que remata
  mostrar('listas-recarga', algunhaDesactivada && !enPausa);
}


/**
 * Pinta o interruptor da análise do contido e a nota de debaixo
 */
function pintarAnaliseContido(axustes: Axustes, enPausa: boolean): void
{
  const activada = axustes.contido;

  pintarInterruptor('analise-contido', activada, enPausa);

  // Coma a nota das listas: só se ve se a análise se pode desactivar ou xa
  // o está
  mostrar('contido-nota', enPausa || !activada);

  // En pausa, activala non recarga nada ata que remata
  mostrar('contido-recarga', !activada && !enPausa);
}


/**
 * Pinta os axustes do bloqueo. Chámaa main.ts cada vez que pinta a
 * páxina, cos datos que acaba de ler.
 *
 * @param axustes - axustes gardados
 * @param estado - estado da protección
 */
export function pintarProteccion(axustes: Axustes, estado: Estado): void
{
  const enPausa = estado === 'enPausa';
  const hai = axustes.permitidas.length > 0;

  // 1. Explicación do que se pode cambiar agora
  mostrar('cambios-sen-pausa', !enPausa);
  mostrar('cambios-en-pausa', enPausa);

  // 2. Lista de webs permitidas, feita de novo cada vez
  const filas: HTMLLIElement[] = [];

  for (const dominio of axustes.permitidas)
  {
    filas.push(crearFilaWeb(dominio));
  }

  elemento('permitidas').replaceChildren(...filas);
  mostrar('permitidas-ningunha', !hai);

  // En pausa, quitar unha web non recarga nada ata que remata
  mostrar('permitidas-recarga', hai && !enPausa);

  // 3. Se a pausa acaba de empezar ou de rematar, a mensaxe de erro que
  //    houbese xa non vale. O campo aínda está como no último pintado:
  //    desactivado se non había pausa.
  const campoWeb = campo('web-nova');
  const estabaEnPausa = !campoWeb.disabled;

  if (enPausa !== estabaEnPausa)
  {
    ocultarErro('erro-web');
  }

  // Rematou cunha web sen engadir: avisalo e baleirar o campo
  if (!enPausa && campoWeb.value !== '')
  {
    campoWeb.value = '';
    mostrarErro('erro-web', ERRO_PAUSA_REMATADA);
  }

  // 4. Permitir unha web protexe menos: só en pausa
  desactivar('web-nova', !enPausa);
  desactivar('permitir', !enPausa);

  // 5. Listas
  pintarListas(axustes, enPausa);

  // 6. Análise do contido
  pintarAnaliseContido(axustes, enPausa);
}


/**
 * Conecta un interruptor co axuste que cambia
 *
 * @param id - id do interruptor
 * @param axuste - axuste que activa ou desactiva
 */
function conectarInterruptor(id: string, axuste: AxusteConInterruptor): void
{
  const interruptor = campo(id);

  interruptor.addEventListener('change', async () =>
  {
    // Ler o interruptor agora: mentres se garda, a páxina de opcións pode
    // volver pintarse
    const activado = interruptor.checked;

    await unhaCadaVez(() => activarOuDesactivar(axuste, activado));

    // O navegador xa moveu o interruptor ao premelo. Se o cambio non se
    // gardou, isto déixao como estaba.
    repintar();
  });
}


/**
 * Conecta o formulario das webs permitidas e os interruptores
 *
 * @param pintarPaxina - función de main.ts que le os datos e pinta a
 *                       páxina enteira
 */
export function prepararProteccion(pintarPaxina: () => void): void
{
  repintar = pintarPaxina;

  elemento('permitir-web').addEventListener('submit', (evento) =>
  {
    // Non enviar o formulario: recargaría a páxina
    evento.preventDefault();
    unhaCadaVez(permitirWeb);
  });

  for (const lista of LISTAS)
  {
    conectarInterruptor('lista-' + lista, lista);
  }

  conectarInterruptor('analise-contido', 'contido');
}
