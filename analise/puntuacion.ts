// Puntuación da análise do contido: decide se unha páxina se bloquea.
//
// As sinais miran dúas cousas:
//   - tema: se a web trata de xogo (vocabulario, nome da web)
//   - funcionalidade: se a web permite xogar (botóns, cotas, nomes internos dos elementos HTML)
//
// Cada sinal é forte ou débil:
//   - forte: case só aparece nas webs que ofrecen xogo
//   - débil: tamén aparece noutras webs (noticias, bancos, tendas...)
//
// O tema e a funcionalidade reciben 2 puntos se teñen algunha sinal
// forte, 1 se só teñen débiles e 0 se non teñen ningunha. Varias sinais
// débiles valen o mesmo ca unha: falar moito de xogo non é ofrecer xogo.
//
// A páxina bloquéase se o tema e a funcionalidade teñen algún punto e
// entre os dous chegan ao límite. Ningunha sinal bloquea soa. O límite
// depende do nivel de detección, que se escolle na páxina de opcións.
//
// Suma do tema e da funcionalidade («non»: nunca se bloquea):
//
//                |       Funcionalidade
//      Tema      |  0   |  1 (débil)  |  2 (forte)
//   -------------+------+-------------+------------
//   0            | non  | non         | non
//   1 (débil)    | non  | 2           | 3
//   2 (forte)    | non  | 3           | 4
//
// Que se bloquea en cada nivel:
//   baixo (límite 4) → só forte + forte
//   medio (límite 3) → tamén forte + débil
//   alto  (límite 2) → tamén débil + débil
//
// Nunha noticia ou na páxina dun medio, a funcionalidade baixa un punto
// antes de decidir. A suma queda como moito en 3: no nivel baixo, estas
// páxinas nunca se bloquean.


// Puntos dunha sinal forte e dunha débil
const PUNTOS_FORTE = 2;
const PUNTOS_DEBIL = 1;

// Nivel de detección: canto máis alto, máis páxinas se bloquean
export type NivelDeteccion = 'baixo' | 'medio' | 'alto';

// Puntos que teñen que sumar o tema e a funcionalidade para bloquear, en
// cada nivel. Van ao revés ca o nivel: con menos puntos bloquéase máis.
const LIMITES: Record<NivelDeteccion, number> =
{
  baixo: 4,
  medio: 3,
  alto: 2,
};

// Cotas nas que se fai clic que fan falta para que conten. Menos poden
// ser outros números normais: a velocidade dun reprodutor de vídeo («1.25») ou
// uns poucos datos dunha web de banca.
const MINIMO_COTAS = 5;


/**
 * Sinais atopadas na páxina
 */
export interface Sinais
{
  // Tema: se a web trata de xogo
  palabrasDominio: string[];     // débil
  dominioEspello: boolean;       // forte
  vocabularioForte: string[];    // forte
  vocabularioDebil: string[];    // débil

  // Funcionalidade: se a web permite xogar
  botonsFortes: string[];        // forte
  botonsDebiles: string[];       // débil
  nomesInternos: string[];       // débil
  cotasConClic: number;          // forte se chegan ao mínimo

  // Resta: a páxina declárase noticia ou medio
  noticia: boolean;
}

/**
 * Puntos do tema e da funcionalidade, e decisión
 */
export interface Puntuacion
{
  tema: number;
  funcionalidade: number;
  bloquear: boolean;
}


/**
 * Devolve os puntos que fan falta para bloquear nun nivel de detección
 */
export function limiteDoNivel(nivel: NivelDeteccion): number
{
  return LIMITES[nivel];
}


/**
 * Devolve os puntos dunha parte (tema ou funcionalidade) segundo a
 * sinal máis forte atopada: 2 se hai algunha forte, 1 se só hai
 * débiles e 0 se non hai ningunha. Non importa cantas haxa.
 * Só se usa neste ficheiro (non leva export).
 */
function puntosDasSinais(algunhaForte: boolean, algunhaDebil: boolean): number
{
  if (algunhaForte)
  {
    return PUNTOS_FORTE;
  }

  if (algunhaDebil)
  {
    return PUNTOS_DEBIL;
  }

  return 0;
}


/**
 * Puntúa a páxina e decide se se bloquea
 *
 * @param sinais - sinais atopadas na páxina
 * @param limite - puntos que fan falta para bloquear (limiteDoNivel)
 */
export function puntuar(sinais: Sinais, limite: number): Puntuacion
{
  // 1. Tema: o vocabulario e o nome da web
  const temaForte = sinais.vocabularioForte.length > 0 || sinais.dominioEspello;
  const temaDebil = sinais.vocabularioDebil.length > 0 || sinais.palabrasDominio.length > 0;
  const tema = puntosDasSinais(temaForte, temaDebil);

  // 2. Funcionalidade: os botóns, as cotas e os nomes internos
  const funcionalidadeForte = sinais.botonsFortes.length > 0 || sinais.cotasConClic >= MINIMO_COTAS;
  const funcionalidadeDebil = sinais.botonsDebiles.length > 0 || sinais.nomesInternos.length > 0;

  // O valor de funcionalidade pode cambiar no seguinte paso.
  let funcionalidade = puntosDasSinais(funcionalidadeForte, funcionalidadeDebil);

  // 3. Nunha noticia ou na páxina dun medio, o que parece funcionalidade
  //    adoita ser publicidade (un recadro de cotas, un botón «Apostar»):
  //    baixa un punto. Baixa a funcionalidade e non o tema para que unha
  //    web de xogo que se declare noticia ou medio siga bloqueándose se
  //    ten cotas ou botóns fortes.
  if (sinais.noticia && funcionalidade > 0)
  {
    funcionalidade = funcionalidade - 1;
  }

  // 4. Decidir: os dous con algún punto e a suma no límite
  const ambosConPuntos = tema > 0 && funcionalidade > 0;
  const suma = tema + funcionalidade;
  const bloquear = ambosConPuntos && suma >= limite;

  return {
    tema: tema,
    funcionalidade: funcionalidade,
    bloquear: bloquear,
  };
}
