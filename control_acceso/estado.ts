// Regras do control de acceso: en que estado está a protección e que
// cambios se permiten. Estas funcións só fan cálculos: os datos e a hora
// actual chegan como parámetros, e así pódense probar con horas fixas.
//
// As horas son milisegundos desde 1970, como as devolve Date.now().


// Estados da protección:
//   activa       → bloquéase segundo os axustes (axustes.ts)
//   pausaPedida  → pediuse unha pausa e está programada: empezará cando
//                  acabe a espera. Mentres, séguese bloqueando.
//   enPausa      → a pausa empezou: non se bloquea nada ata que acabe
export type Estado = 'activa' | 'pausaPedida' | 'enPausa';


// Horas dunha pausa
export interface Pausa
{
  desde: number;
  ata: number;
}


/**
 * Calcula o estado da protección a partir das horas da pausa gardada.
 *
 * O estado non se garda: depende da hora. Así cambia só cando chega o
 * momento, sen que ninguén teña que escribir nada.
 *
 * Ante datos raros, a protección queda activa.
 *
 * @param pausaDesde - hora á que empeza a pausa, ou null se non hai
 * @param pausaAta - hora á que acaba a pausa, ou null se non hai
 * @param agora - hora actual
 */
export function calcularEstado(pausaDesde: number | null, pausaAta: number | null, agora: number): Estado
{
  // Sen pausa gardada (ou só cunha das dúas horas): activa
  if (pausaDesde === null || pausaAta === null)
  {
    return 'activa';
  }

  // As horas teñen que ser números normais: NaN ou Infinity
  // deixarían a pausa sen final
  if (!Number.isFinite(pausaDesde) || !Number.isFinite(pausaAta))
  {
    return 'activa';
  }

  // A pausa ten que empezar antes de acabar
  if (pausaDesde >= pausaAta)
  {
    return 'activa';
  }

  // Antes do inicio: a pausa está pedida e programada para cando acabe
  // a espera
  if (agora < pausaDesde)
  {
    return 'pausaPedida';
  }

  // Desde o inicio ata xusto antes do final: en pausa
  if (agora < pausaAta)
  {
    return 'enPausa';
  }

  // Desde o final: a pausa acabou e a protección volve soa
  return 'activa';
}


/**
 * Di a que hora será o próximo cambio de estado: o inicio da pausa se
 * está pedida, ou o final se está en pausa. Úsase para programar a alarma
 * e para volver pintar o popup e a páxina de opcións.
 * Se a protección está activa, non hai ningún cambio previsto (null).
 *
 * @param pausaDesde - hora á que empeza a pausa, ou null se non hai
 * @param pausaAta - hora á que acaba a pausa, ou null se non hai
 * @param agora - hora actual
 */
export function proximoCambio(pausaDesde: number | null, pausaAta: number | null, agora: number): number | null
{
  const estado = calcularEstado(pausaDesde, pausaAta, agora);

  // Pausa pedida: o próximo cambio é cando empeza
  if (estado === 'pausaPedida')
  {
    return pausaDesde;
  }

  // En pausa: o próximo cambio é cando acaba
  if (estado === 'enPausa')
  {
    return pausaAta;
  }

  // Activa: non cambia ata que alguén pida unha pausa
  return null;
}


/**
 * Calcula as horas dunha pausa nova.
 *
 * Sen persoa de apoio, a pausa empeza cando acaba a espera. Con
 * persoa, empeza xa: quen chama ten que comprobar antes o seu código.
 *
 * @param espera - duración da espera, en milisegundos
 * @param duracion - duración da pausa, en milisegundos
 * @param conPersona - se hai persoa de apoio (e xa deu o seu código)
 * @param agora - hora actual
 */
export function calcularPausa(espera: number, duracion: number, conPersona: boolean, agora: number): Pausa
{
  // Hora de inicio: xa (con persoa) ou ao acabar a espera (sen persoa)
  let desde: number;

  if (conPersona)
  {
    desde = agora;
  }
  else
  {
    desde = agora + espera;
  }

  // Hora de final: o inicio máis a duración da pausa
  const ata = desde + duracion;

  return {
    desde: desde,
    ata: ata,
  };
}


/**
 * Di se se pode cambiar a espera no estado actual: baixala protexe menos,
 * así que só se pode en pausa; subila, sempre.
 *
 * @param actual - espera actual, en milisegundos
 * @param nova - espera que se quere poñer, en milisegundos
 * @param estado - estado da protección
 */
export function podeCambiarEspera(actual: number, nova: number, estado: Estado): boolean
{
  // Cunha pausa pedida aínda non: a protección segue activa ata que
  // empeza
  if (nova < actual && estado !== 'enPausa')
  {
    return false;
  }

  return true;
}
