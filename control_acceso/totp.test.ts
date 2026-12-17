// Probas dos códigos TOTP. Execútanse con: npm test
//
// Os resultados esperados saen das propias normas: se os nosos cálculos
// dan o mesmo que os exemplos oficiais, están ben feitos.

import { describe, expect, it } from 'vitest';       // funcións para escribir probas
import
{
  codificarBase32,
  decodificarBase32,
  eClaveValida,
  xerarClave,
  pasoDe,
  xerarCodigo,
  verificarCodigo,
  enderezoOtpauth,
} from '@/control_acceso/totp';                      // funcións que se proban


// Clave dos exemplos dos RFC 4226 e 6238: o texto «12345678901234567890»,
// escrito en Base32
const CLAVE_RFC = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';

// Hora fixa para as probas: venres 11 de decembro de 2026, ás 18:00 (UTC).
// En Date.UTC os meses contan desde 0: 11 é decembro.
const AGORA = Date.UTC(2026, 11, 11, 18, 0);

// TextEncoder pasa un texto aos seus bytes
const codificadorTexto = new TextEncoder();


// Exemplos oficiais de Base32 (RFC 4648, sección 10), sen os «=» do
// final: as nosas claves sempre teñen 32 caracteres e non os levan
const CASOS_BASE32 =
[
  { texto: '', base32: '' },
  { texto: 'f', base32: 'MY' },
  { texto: 'fo', base32: 'MZXQ' },
  { texto: 'foo', base32: 'MZXW6' },
  { texto: 'foob', base32: 'MZXW6YQ' },
  { texto: 'fooba', base32: 'MZXW6YTB' },
  { texto: 'foobar', base32: 'MZXW6YTBOI' },
  { texto: '12345678901234567890', base32: CLAVE_RFC },
];


// Base32 nos dous sentidos, cos exemplos oficiais
describe('Base32', () =>
{
  for (const caso of CASOS_BASE32)
  {
    it('«' + caso.texto + '» codifícase como «' + caso.base32 + '»', () =>
    {
      const bytes = codificadorTexto.encode(caso.texto);
      const resultado = codificarBase32(bytes);

      expect(resultado).toBe(caso.base32);
    });

    it('«' + caso.base32 + '» decodifícase como «' + caso.texto + '»', () =>
    {
      const esperado = codificadorTexto.encode(caso.texto);
      const resultado = decodificarBase32(caso.base32);

      expect(resultado).toEqual(esperado);
    });
  }
});


// Cada caso: un texto, se é unha clave válida e por que
const CASOS_CLAVE =
[
  {
    motivo: '32 caracteres do alfabeto: válida',
    clave: CLAVE_RFC,
    esperado: true,
  },
  {
    motivo: 'curta de máis: non válida',
    clave: 'GEZDGNBVGY3TQOJQ',
    esperado: false,
  },
  {
    motivo: 'cun 0, que non está no alfabeto: non válida',
    clave: 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJ0',
    esperado: false,
  },
  {
    motivo: 'en minúsculas: non válida',
    clave: 'gezdgnbvgy3tqojqgezdgnbvgy3tqojq',
    esperado: false,
  },
  {
    motivo: 'baleira: non válida',
    clave: '',
    esperado: false,
  },
];


// Que claves se aceptan
describe('eClaveValida', () =>
{
  for (const caso of CASOS_CLAVE)
  {
    it(caso.motivo, () =>
    {
      const resultado = eClaveValida(caso.clave);

      expect(resultado).toBe(caso.esperado);
    });
  }
});


// Claves novas
describe('xerarClave', () =>
{
  it('xera unha clave válida', () =>
  {
    const clave = xerarClave();

    expect(eClaveValida(clave)).toBe(true);
  });

  it('dúas claves seguidas son distintas', () =>
  {
    const primeira = xerarClave();
    const segunda = xerarClave();

    expect(primeira).not.toBe(segunda);
  });
});


// Exemplos oficiais do RFC 4226 (apéndice D): o código de 6 cifras para
// os contadores do 0 ao 9
const CODIGOS_RFC_4226 =
[
  '755224',
  '287082',
  '359152',
  '969429',
  '338314',
  '254676',
  '287922',
  '162583',
  '399871',
  '520489',
];

// Exemplos oficiais do RFC 6238 (apéndice B, SHA-1): a hora en segundos e
// o código. O RFC dá 8 cifras; comparamos as 6 últimas, que son
// exactamente o código de 6 cifras (o resto de dividir entre un millón).
const CODIGOS_RFC_6238 =
[
  { segundos: 59, codigo: '94287082' },
  { segundos: 1111111109, codigo: '07081804' },
  { segundos: 1111111111, codigo: '14050471' },
  { segundos: 1234567890, codigo: '89005924' },
  { segundos: 2000000000, codigo: '69279037' },
  { segundos: 20000000000, codigo: '65353130' },
];


// Os códigos coinciden cos exemplos oficiais
describe('xerarCodigo', () =>
{
  for (let contador = 0; contador < CODIGOS_RFC_4226.length; contador = contador + 1)
  {
    const esperado = CODIGOS_RFC_4226[contador];

    it('RFC 4226, contador ' + contador + ': ' + esperado, async () =>
    {
      const codigo = await xerarCodigo(CLAVE_RFC, contador);

      expect(codigo).toBe(esperado);
    });
  }

  for (const caso of CODIGOS_RFC_6238)
  {
    // slice(2) quita as dúas primeiras cifras das 8 do RFC
    const esperado = caso.codigo.slice(2);

    it('RFC 6238, ' + caso.segundos + ' s: ' + esperado, async () =>
    {
      const paso = pasoDe(caso.segundos * 1000);
      const codigo = await xerarCodigo(CLAVE_RFC, paso);

      expect(codigo).toBe(esperado);
    });
  }
});


// Comprobar códigos ás 18:00 coa clave dos RFC
describe('verificarCodigo', () =>
{
  const actual = pasoDe(AGORA);

  it('o código do paso actual vale e devolve ese paso', async () =>
  {
    const codigo = await xerarCodigo(CLAVE_RFC, actual);
    const resultado = await verificarCodigo(CLAVE_RFC, codigo, null, AGORA);

    expect(resultado).toEqual({ resultado: 'correcto', paso: actual });
  });

  it('o do paso anterior vale (móbil atrasado)', async () =>
  {
    const codigo = await xerarCodigo(CLAVE_RFC, actual - 1);
    const resultado = await verificarCodigo(CLAVE_RFC, codigo, null, AGORA);

    expect(resultado).toEqual({ resultado: 'correcto', paso: actual - 1 });
  });

  it('o do paso seguinte vale e devolve o seguinte (móbil adiantado)', async () =>
  {
    const codigo = await xerarCodigo(CLAVE_RFC, actual + 1);
    const resultado = await verificarCodigo(CLAVE_RFC, codigo, null, AGORA);

    expect(resultado).toEqual({ resultado: 'correcto', paso: actual + 1 });
  });

  it('dous pasos atrás xa non vale', async () =>
  {
    const codigo = await xerarCodigo(CLAVE_RFC, actual - 2);
    const resultado = await verificarCodigo(CLAVE_RFC, codigo, null, AGORA);

    expect(resultado.resultado).toBe('incorrecto');
  });

  it('dous pasos adiante tampouco', async () =>
  {
    const codigo = await xerarCodigo(CLAVE_RFC, actual + 2);
    const resultado = await verificarCodigo(CLAVE_RFC, codigo, null, AGORA);

    expect(resultado.resultado).toBe('incorrecto');
  });

  it('un código xa usado non vale outra vez', async () =>
  {
    const codigo = await xerarCodigo(CLAVE_RFC, actual);
    const resultado = await verificarCodigo(CLAVE_RFC, codigo, actual, AGORA);

    expect(resultado.resultado).toBe('xaUsado');
  });

  it('un código anterior ao último usado tampouco', async () =>
  {
    const codigo = await xerarCodigo(CLAVE_RFC, actual - 1);
    const resultado = await verificarCodigo(CLAVE_RFC, codigo, actual, AGORA);

    expect(resultado.resultado).toBe('xaUsado');
  });

  it('o código con espazos vale («123 456»)', async () =>
  {
    const codigo = await xerarCodigo(CLAVE_RFC, actual);
    const conEspazo = codigo.slice(0, 3) + ' ' + codigo.slice(3);
    const resultado = await verificarCodigo(CLAVE_RFC, conEspazo, null, AGORA);

    expect(resultado.resultado).toBe('correcto');
  });

  it('cinco cifras, letras ou nada: incorrecto', async () =>
  {
    const cinco = await verificarCodigo(CLAVE_RFC, '12345', null, AGORA);
    const letras = await verificarCodigo(CLAVE_RFC, 'abcdef', null, AGORA);
    const baleiro = await verificarCodigo(CLAVE_RFC, '', null, AGORA);

    expect(cinco.resultado).toBe('incorrecto');
    expect(letras.resultado).toBe('incorrecto');
    expect(baleiro.resultado).toBe('incorrecto');
  });

  it('cunha clave non válida, ningún código vale', async () =>
  {
    const codigo = await xerarCodigo(CLAVE_RFC, actual);
    const resultado = await verificarCodigo('hola', codigo, null, AGORA);

    expect(resultado.resultado).toBe('incorrecto');
  });
});


// Texto do código QR
describe('enderezoOtpauth', () =>
{
  it('leva a clave e o nome, coa tilde codificada', () =>
  {
    const enderezo = enderezoOtpauth(CLAVE_RFC);
    const esperado = 'otpauth://totp/F%C3%B3raDeXogo?secret=' + CLAVE_RFC + '&issuer=F%C3%B3raDeXogo';

    expect(enderezo).toBe(esperado);
  });
});
