// Probas dos dominios das webs permitidas. Execútanse con: npm test

import { describe, expect, it } from 'vitest';       // funcións para escribir probas
import
{
  limparDominio,
  permitidaQueCobre,
  estaPermitido,
} from '@/control_acceso/dominios';                  // funcións que se proban


// Cada caso: o que se escribe, o dominio que debe quedar e por que
const CASOS_VALIDOS =
[
  {
    motivo: 'un dominio queda igual',
    texto: 'exemplo.com',
    esperado: 'exemplo.com',
  },
  {
    motivo: 'dun enderezo enteiro queda só o dominio',
    texto: 'https://www.exemplo.com/xogos?a=1#inicio',
    esperado: 'exemplo.com',
  },
  {
    motivo: 'tamén vale con http',
    texto: 'http://exemplo.com',
    esperado: 'exemplo.com',
  },
  {
    motivo: 'con ruta e sen protocolo',
    texto: 'exemplo.com/xogos',
    esperado: 'exemplo.com',
  },
  {
    motivo: 'con outro enderezo dentro dos parámetros',
    texto: 'exemplo.com/ir?a=https://outra.com',
    esperado: 'exemplo.com',
  },
  {
    motivo: 'quítase o porto',
    texto: 'exemplo.com:8080',
    esperado: 'exemplo.com',
  },
  {
    motivo: 'as maiúsculas pasan a minúsculas',
    texto: 'HTTPS://WWW.Exemplo.COM',
    esperado: 'exemplo.com',
  },
  {
    motivo: 'quítanse os espazos dos extremos',
    texto: '  exemplo.com  ',
    esperado: 'exemplo.com',
  },
  {
    motivo: 'quítase o punto final',
    texto: 'exemplo.com.',
    esperado: 'exemplo.com',
  },
  {
    motivo: 'un subdominio consérvase',
    texto: 'xogos.exemplo.com',
    esperado: 'xogos.exemplo.com',
  },
  {
    motivo: 'o www non se quita se só queda a terminación',
    texto: 'www.com',
    esperado: 'www.com',
  },
  {
    motivo: 'o ñ pasa á forma que usa o navegador',
    texto: 'españa.es',
    esperado: 'xn--espaa-rta.es',
  },
  {
    motivo: 'un dominio pode empezar por cifras',
    texto: '123.es',
    esperado: '123.es',
  },
];

// Cada caso: o que se escribe, o erro que debe dar e por que
const CASOS_CON_ERRO =
[
  {
    motivo: 'un nome sen terminación',
    texto: 'exemplo',
    esperado: 'senTerminacion',
  },
  {
    motivo: 'un nome sen terminación, con www',
    texto: 'www',
    esperado: 'senTerminacion',
  },
  {
    motivo: 'localhost tampouco ten terminación',
    texto: 'http://localhost:3000',
    esperado: 'senTerminacion',
  },
  {
    motivo: 'baleiro',
    texto: '',
    esperado: 'nonValida',
  },
  {
    motivo: 'só espazos',
    texto: '   ',
    esperado: 'nonValida',
  },
  {
    motivo: 'varias palabras',
    texto: 'unha web calquera',
    esperado: 'nonValida',
  },
  {
    motivo: 'dúas webs separadas por unha coma',
    texto: 'exemplo.com,exemplo.org',
    esperado: 'nonValida',
  },
  {
    motivo: 'un asterisco',
    texto: '*.exemplo.com',
    esperado: 'nonValida',
  },
  {
    motivo: 'unha dirección IP',
    texto: '192.168.1.1',
    esperado: 'nonValida',
  },
  {
    motivo: 'unha dirección IPv6',
    texto: 'http://[::1]/',
    esperado: 'nonValida',
  },
  {
    motivo: 'un número solto, que new URL() converte nunha IP',
    texto: '777',
    esperado: 'nonValida',
  },
  {
    motivo: 'só a terminación',
    texto: '.com',
    esperado: 'nonValida',
  },
  {
    motivo: 'dous puntos seguidos',
    texto: 'exemplo..com',
    esperado: 'nonValida',
  },
  {
    motivo: 'un protocolo que non é dunha web',
    texto: 'ftp://exemplo.com',
    esperado: 'nonValida',
  },
  {
    motivo: 'unha páxina do navegador',
    texto: 'chrome://extensions',
    esperado: 'nonValida',
  },
];

// Webs permitidas nas probas de cobertura: unha web enteira e só un
// subdominio doutra
const PERMITIDAS = ['exemplo.com', 'xogos.outra.com'];

// Cada caso: un dominio, a web permitida que o cobre e por que
const CASOS_COBERTURA =
[
  {
    motivo: 'a mesma web',
    dominio: 'exemplo.com',
    esperado: 'exemplo.com',
  },
  {
    motivo: 'a web con www',
    dominio: 'www.exemplo.com',
    esperado: 'exemplo.com',
  },
  {
    motivo: 'un subdominio de varios niveis',
    dominio: 'a.b.exemplo.com',
    esperado: 'exemplo.com',
  },
  {
    motivo: 'outra web que remata igual non está cuberta',
    dominio: 'outroexemplo.com',
    esperado: null,
  },
  {
    motivo: 'o mesmo nome con outra terminación tampouco',
    dominio: 'exemplo.org',
    esperado: null,
  },
  {
    motivo: 'un dominio que só empeza igual tampouco',
    dominio: 'exemplo.com.outra.org',
    esperado: null,
  },
  {
    motivo: 'o subdominio permitido si',
    dominio: 'xogos.outra.com',
    esperado: 'xogos.outra.com',
  },
  {
    motivo: 'permitir un subdominio non permite a web enteira',
    dominio: 'outra.com',
    esperado: null,
  },
];


describe('limparDominio, o que se acepta', () =>
{
  for (const caso of CASOS_VALIDOS)
  {
    it(caso.motivo, () =>
    {
      const resultado = limparDominio(caso.texto);

      expect(resultado).toEqual({ dominio: caso.esperado, erro: null });
    });
  }
});


describe('limparDominio, o que se rexeita', () =>
{
  for (const caso of CASOS_CON_ERRO)
  {
    it(caso.motivo, () =>
    {
      const resultado = limparDominio(caso.texto);

      expect(resultado).toEqual({ dominio: null, erro: caso.esperado });
    });
  }
});


describe('permitidaQueCobre', () =>
{
  for (const caso of CASOS_COBERTURA)
  {
    it(caso.motivo, () =>
    {
      const resultado = permitidaQueCobre(caso.dominio, PERMITIDAS);

      expect(resultado).toBe(caso.esperado);
    });
  }

  it('sen webs permitidas, non se cobre ningunha', () =>
  {
    const resultado = permitidaQueCobre('exemplo.com', []);

    expect(resultado).toBe(null);
  });
});


describe('estaPermitido', () =>
{
  it('un subdominio dunha web permitida está permitido', () =>
  {
    const resultado = estaPermitido('www.exemplo.com', PERMITIDAS);

    expect(resultado).toBe(true);
  });

  it('unha web que non está na lista, non', () =>
  {
    const resultado = estaPermitido('exemplo.org', PERMITIDAS);

    expect(resultado).toBe(false);
  });
});
