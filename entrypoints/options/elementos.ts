// Funcións de axuda da páxina de opcións: buscar e cambiar os seus
// elementos e gardar os cambios dun en un. Van nun ficheiro á parte para
// que as poidan usar main.ts, persoa.ts e proteccion.ts: se as importasen
// de main.ts, executarían outra vez o arranque da páxina.


// Se hai unha acción en curso (ver unhaCadaVez)
let ocupada = false;


/**
 * Busca un elemento da páxina polo seu id. Se non existe, o HTML e
 * este código non coinciden: devolve un erro claro.
 */
export function elemento(id: string): HTMLElement
{
  const atopado = document.getElementById(id);

  if (atopado === null)
  {
    throw new Error(`Falta o elemento #${id} en options.html`);
  }

  return atopado;
}


/**
 * Busca un campo de texto da páxina polo seu id, para ler ou cambiar o
 * que ten escrito
 */
export function campo(id: string): HTMLInputElement
{
  const atopado = elemento(id);

  if (!(atopado instanceof HTMLInputElement))
  {
    throw new Error(`#${id} non é un campo de texto en options.html`);
  }

  return atopado;
}


/**
 * Mostra ou oculta un elemento
 */
export function mostrar(id: string, visible: boolean): void
{
  elemento(id).hidden = !visible;
}


/**
 * Mostra unha mensaxe de erro debaixo dun campo
 *
 * @param id - id do parágrafo do erro
 * @param texto - mensaxe
 */
export function mostrarErro(id: string, texto: string): void
{
  elemento(id).textContent = texto;
  mostrar(id, true);
}


/**
 * Oculta e baleira unha mensaxe de erro
 */
export function ocultarErro(id: string): void
{
  elemento(id).textContent = '';
  mostrar(id, false);
}


/**
 * Activa ou desactiva un campo ou un botón
 */
export function desactivar(id: string, desactivado: boolean): void
{
  elemento(id).toggleAttribute('disabled', desactivado);
}


/**
 * Devolve os radios dun grupo
 */
export function radios(nome: string): HTMLInputElement[]
{
  const lista = document.querySelectorAll<HTMLInputElement>(`input[name="${nome}"]`);

  return Array.from(lista);
}


/**
 * Devolve a duración escollida nun grupo de radios, en milisegundos, ou
 * null se non hai ningún escollido
 */
export function escollido(nome: string): number | null
{
  for (const radio of radios(nome))
  {
    if (radio.checked)
    {
      return Number(radio.value);
    }
  }

  return null;
}


/**
 * Executa unha acción se non hai outra en curso. Mentres tanto ignóranse
 * as demais (por exemplo, un dobre clic), para non comprobar un código
 * nin gardar dúas veces.
 *
 * @param accion - o que hai que facer
 */
export async function unhaCadaVez(accion: () => Promise<void>): Promise<void>
{
  if (ocupada)
  {
    return;
  }

  ocupada = true;

  try
  {
    await accion();
  }
  finally
  {
    ocupada = false;
  }
}
