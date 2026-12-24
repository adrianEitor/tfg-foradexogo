// Funcións de axuda para buscar e cambiar elementos da páxina de
// opcións. Van nun ficheiro á parte para que as poidan usar main.ts e
// persoa.ts: se persoa.ts as importase de main.ts, executaría outra vez
// o arranque da páxina.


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
