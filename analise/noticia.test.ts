// Probas do recoñecemento de noticias. Execútanse con: npm test

import { describe, expect, it } from 'vitest';     // funcións para escribir probas
import { eNoticia } from '@/analise/noticia';      // función que se proba


const CASOS =
[
  {
    motivo: 'tipo NewsArticle no primeiro nivel',
    bloques: ['{"@context": "https://schema.org", "@type": "NewsArticle"}'],
    esperado: true,
  },
  {
    motivo: 'dentro dunha lista @graph',
    bloques: ['{"@graph": [{"@type": "WebSite"}, {"@type": "NewsArticle"}]}'],
    esperado: true,
  },
  {
    motivo: 'dentro doutros datos',
    bloques: ['{"@type": "WebPage", "mainEntity": {"@type": "NewsArticle"}}'],
    esperado: true,
  },
  {
    motivo: 'tipo nunha lista de tipos',
    bloques: ['{"@type": ["Article", "NewsArticle"]}'],
    esperado: true,
  },
  {
    motivo: 'tipo de noticia máis concreto',
    bloques: ['{"@type": "OpinionNewsArticle"}'],
    esperado: true,
  },
  {
    motivo: 'tipo escrito na forma longa',
    bloques: ['{"@type": "https://schema.org/NewsArticle"}'],
    esperado: true,
  },
  {
    motivo: 'Article non é noticia (póñeno tamén os afiliados)',
    bloques: ['{"@type": "Article"}'],
    esperado: false,
  },
  {
    motivo: 'portada dun medio: NewsMediaOrganization',
    bloques: ['{"@type": ["WebSite", "NewsMediaOrganization"]}'],
    esperado: true,
  },
  {
    motivo: 'Organization non é medio (póñeno tamén os operadores)',
    bloques: ['{"@type": "Organization"}'],
    esperado: false,
  },
  {
    motivo: 'outros tipos non son noticia',
    bloques: ['{"@type": "FAQPage"}', '{"@type": "BreadcrumbList"}'],
    esperado: false,
  },
  {
    motivo: 'un bloque mal escrito ignórase e mírase o seguinte',
    bloques: ['{"@type": "NewsArt', '{"@type": "NewsArticle"}'],
    esperado: true,
  },
  {
    motivo: 'unha páxina sen bloques non é noticia',
    bloques: [],
    esperado: false,
  },
];

describe('eNoticia', () =>
{
  for (const caso of CASOS)
  {
    it(caso.motivo, () =>
    {
      const resultado = eNoticia(caso.bloques);

      expect(resultado).toBe(caso.esperado);
    });
  }
});
