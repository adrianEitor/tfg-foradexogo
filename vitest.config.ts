// Configuración de Vitest, que executa as probas das funcións de analise/
// (npm test). Segue a guía de WXT: https://wxt.dev/guide/essentials/unit-testing.html

import { defineConfig } from 'vitest/config';            // configuración de Vitest
import { WxtVitest } from 'wxt/testing/vitest-plugin';   // prepara o contorno de WXT (alias @/...)


export default defineConfig(
{
  plugins: [WxtVitest()],

  test:
  {
    // As probas execútanse en Node, sen navegador: só se proban
    // funcións que calculan, non as que tocan a páxina
    environment: 'node',
  },
});
