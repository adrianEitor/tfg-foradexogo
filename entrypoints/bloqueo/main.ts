// Páxina de bloqueo. Chega aquí por dúas vías:
//   - as regras estáticas (scripts/build_rules.py), con ?fonte=
//   - o bloqueo por contido (entrypoints/contido.content), con
//     ?fonte=contido e ?url=
// Os dous parámetros son opcionais: sen eles, a páxina mostra só o
// texto xeral.

import { sumarBloqueo } from '@/control_acceso/rexistro';  // contar as páxinas bloqueadas


// Texto de cada fonte. Un Map, e non un obxecto, para que un valor
// como ?fonte=toString non devolva nada herdado de Object.
// Map non busca propiedades herdadas, só as que se engadiron explícitamente. Por exemplo,
//   TEXTOS_FONTE.get('toString') === undefined
const TEXTOS_FONTE = new Map<string, string>(
  [
    ['dgoj', 'Esta web é dun operador de xogo autorizado en España.'],
    ['hagezi', 'Esta web está nunha lista pública de webs de xogo.'],
    ['marcas', 'O nome desta web está relacionado cunha marca de xogo coñecida.'],
    ['contido', 'Esta páxina foi detectada como unha web de xogo polo seu contido.'],
  ],
);

// Marca que se garda na entrada do historial cando o bloqueo xa se contou
const XA_CONTADO = 'xaContado';


/**
 * Busca un elemento da páxina polo seu id. Se non existe, o HTML e
 * este código non coinciden: devolve un erro claro.
 */
function elemento(id: string): HTMLElement
{
  const atopado = document.getElementById(id);

  if (atopado === null)
  {
    throw new Error(`Falta o elemento #${id} en bloqueo.html`);
  }

  return atopado;
}


/**
 * Devolve só o dominio dunha URL (bet365.es), ou null se non é válida.
 * Nunca se mostra a URL enteira: podería levar datos persoais na ruta
 * ou na busca, e así tampouco se pode meter texto manipulado.
 */
function obterDominio(url: string | null): string | null
{
  // Sen parámetro, non hai dominio que mostrar
  if (url === null)
  {
    return null;
  }

  // new URL() lanza un erro se o texto non é unha URL válida
  try
  {
    const enderezo = new URL(url);

    // Só ten sentido mostrar webs normais (http e https)
    if (enderezo.protocol !== 'http:' && enderezo.protocol !== 'https:')
    {
      return null;
    }

    return enderezo.hostname;
  }
  catch
  {
    return null;
  }
}


/**
 * Mostra a web e a fonte, se chegaron nos parámetros da URL.
 * Usa textContent e nunca innerHTML: o texto móstrase tal cal e
 * non se pode executar como código (o navegador non o interpreta como HTML).
 */
function mostrarDetalles(): void
{
  const parametros = new URLSearchParams(location.search);

  const dominio = obterDominio(parametros.get('url'));

  // Texto da fonte, ou undefined se non chegou ou non se coñece
  let textoFonte: string | undefined = undefined;
  const fonte = parametros.get('fonte');

  if (fonte !== null)
  {
    textoFonte = TEXTOS_FONTE.get(fonte);
  }

  // Dominio da web bloqueada
  if (dominio !== null)
  {
    const campoDominio = elemento('dominio');
    campoDominio.textContent = dominio;
    campoDominio.hidden = false;
  }

  // Fonte que a recoñeceu. Un valor descoñecido ignórase.
  if (textoFonte !== undefined)
  {
    const campoFonte = elemento('fonte');
    campoFonte.textContent = textoFonte;
    campoFonte.hidden = false;
  }

  // A liña de detalles só aparece se ten algo que mostrar
  if (dominio !== null || textoFonte !== undefined)
  {
    elemento('detalles').hidden = false;
  }
}


/**
 * Abre unha pestana nova e pecha esta. Non se usa history.back():
 * despois dunha redirección podería volver á propia web bloqueada.
 */
async function abrirPestanaNova(): Promise<void>
{
  // Pestana onde está esta páxina, para pechala despois
  const actual = await browser.tabs.getCurrent();

  // Primeiro ábrese a nova: se se pechase antes a actual e fose a
  // única pestana, pecharíase a xanela enteira
  await browser.tabs.create({});

  if (actual !== undefined && actual.id !== undefined)
  {
    await browser.tabs.remove(actual.id);
  }
}


/**
 * Suma este bloqueo ao rexistro, unha soa vez.
 *
 * Recargar esta páxina ou volver a ela co botón de atrás non é un bloqueo
 * novo. Para sabelo, déixase unha marca en history.state: o navegador
 * consérvaa mentres exista esa entrada do historial, e un bloqueo novo crea
 * unha entrada sen ela.
 */
async function contarBloqueo(): Promise<void>
{
  // Dentro dun iframe non se conta: calquera web podería cargar esta
  // páxina así para inflar o total
  if (window.top !== window)
  {
    return;
  }

  // Sen unha fonte coñecida non se bloqueou ningunha web: abriuse esta
  // páxina directamente
  const fonte = new URLSearchParams(location.search).get('fonte');

  if (fonte === null || !TEXTOS_FONTE.has(fonte))
  {
    return;
  }

  if (history.state === XA_CONTADO)
  {
    return;
  }

  history.replaceState(XA_CONTADO, '');
  await sumarBloqueo();
}


// Arranque da páxina de bloqueo.
mostrarDetalles();
elemento('pestana-nova').addEventListener('click', abrirPestanaNova);
contarBloqueo();
