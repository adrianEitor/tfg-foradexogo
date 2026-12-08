// Busca as expresións dunha lista dentro do texto dunha páxina.
//
// O texto e as expresións teñen que vir normalizados (normalizar.ts):
// así as palabras van separadas por un só espazo e pódense buscar
// como palabras completas.


/**
 * Devolve as expresións da lista que aparecen no texto, cada unha unha
 * soa vez e na mesma orde da lista
 *
 * @param texto - texto da páxina, xa normalizado
 * @param expresions - unha das listas de listas.ts, xa normalizada
 */
export function buscarExpresions(texto: string, expresions: string[]): string[]
{
  // Un espazo a cada lado para buscar palabras completas: así
  // « casino » non aparece dentro de « casinos », e unha expresión ao
  // principio ou ao final do texto tamén ten espazos arredor
  const textoConEspazos = ' ' + texto + ' ';

  const atopadas: string[] = [];

  for (const expresion of expresions)
  {
    const expresionConEspazos = ' ' + expresion + ' ';

    // includes di se a expresión aparece no texto. Cada expresión gárdase
    // unha vez aínda que apareza moitas.
    if (textoConEspazos.includes(expresionConEspazos))
    {
      atopadas.push(expresion);
    }
  }

  return atopadas;
}
