// Recoñece as cotas das apostas: números como 5.90 ou 1,85.


// Forma dunha cota. Por partes:
//   ^          o texto empeza aquí
//   \d{1,4}    de 1 a 4 cifras (1, 14, 1000)
//   [.,]       punto ou coma decimal
//   \d{2}      exactamente dúas cifras decimais
//   $          o texto remata aquí: non pode levar nada máis (%, €)
const FORMA_COTA = /^\d{1,4}[.,]\d{2}$/;

// Límites dunha cota: nunca baixa de 1,01, e 1000 abonda para os
// resultados máis improbables
const COTA_MINIMA = 1.01;
const COTA_MAXIMA = 1000;


// Di se un texto é unha cota (só o número, sen nada máis)
export function eCota(texto: string): boolean
{
  // Quitar os espazos dos extremos: « 5.90 » tamén é unha cota
  const recortado = texto.trim();

  // Comprobar a forma antes de converter a número
  if (!FORMA_COTA.test(recortado))
  {
    return false;
  }

  // Number só entende o punto decimal: cambiar a coma por punto
  const conPunto = recortado.replace(',', '.');
  const valor = Number(conPunto);

  // Comprobar que está entre os límites
  if (valor < COTA_MINIMA || valor > COTA_MAXIMA)
  {
    return false;
  }

  return true;
}
