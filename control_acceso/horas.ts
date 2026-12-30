// Horas e datas escritas para a persona, como as mostran a páxina de opcións
// e o popup: «ás 23:50», «mañá ás 00:05», «pasado mañá ás 00:05» ou
// «30/12/2026».
//
// Usan a zona horaria do navegador, porque a persona le a hora do seu
// reloxo.


// Un día, en milisegundos
const DIA = 24 * 60 * 60 * 1000;


/**
 * Escribe unha hora para a persona: «ás 23:50», «mañá ás 00:05» ou
 * «pasado mañá ás 00:05».
 *
 * @param hora - a hora que se quere escribir
 * @param agora - hora actual, para saber se é hoxe ou outro día
 */
export function textoHora(hora: number, agora: number): string
{
  // Hora e minutos, en formato de 24 horas. hourCycle obrígao aínda que o
  // navegador non aplique o formato do galego e use o do seu idioma.
  const reloxo = new Date(hora).toLocaleTimeString('gl', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

  // Días de diferenza entre as dúas datas, contados desde a medianoite.
  // Math.round corrixe os días de 23 ou 25 horas dos cambios de hora.
  const diaHora = new Date(hora);
  diaHora.setHours(0, 0, 0, 0);

  const diaAgora = new Date(agora);
  diaAgora.setHours(0, 0, 0, 0);

  const dias = Math.round((diaHora.getTime() - diaAgora.getTime()) / DIA);

  if (dias === 0)
  {
    return 'ás ' + reloxo;
  }

  if (dias === 1)
  {
    return 'mañá ás ' + reloxo;
  }

  // Coas opcións actuais (24 horas de espera e 1 hora de pausa como
  // moito) non se pasa de aquí
  return 'pasado mañá ás ' + reloxo;
}


/**
 * Escribe a data dunha hora: «30/12/2026».
 *
 * @param hora - a hora da que se quere escribir a data
 */
export function textoData(hora: number): string
{
  const data = new Date(hora);

  // Os meses contan desde 0
  const dia = data.getDate();
  const mes = data.getMonth() + 1;
  const ano = data.getFullYear();

  return dia + '/' + mes + '/' + ano;
}
