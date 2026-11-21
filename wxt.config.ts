import { defineConfig } from 'wxt';

// See https://wxt.dev/api/reference/wxt/interfaces/inlineconfig.html
// Configuración da extensión
export default defineConfig(
{
  manifest:
  {
    // Información básica da extensión
    name: 'FóraDeXogo',
    description: 'Extensión de navegador para a detección e bloqueo de sitios web de apostas en liña.',

    // Permisos necesarios. declarativeNetRequest aplica as regras de bloqueo.
    permissions: ['declarativeNetRequest'],

    // Permiso sobre todas as webs http e https. As regras "redirect"
    // necesítano para levar á páxina de bloqueo (as "block" non), e a
    // fase 2 tamén o necesitará para analizar o contido das páxinas.
    // Por iso Chrome avisa ao instalar de que a extensión "pode ler e
    // cambiar todos os teus datos dos sitios web".
    host_permissions: ['*://*/*'],

    // A páxina de bloqueo ten que ser accesible desde as webs: se non,
    // Chrome non deixa que unha regra redirixa a ela. Consecuencia: unha
    // web pode comprobar se a extensión está instalada intentando cargala.
    web_accessible_resources:
    [
      {
        resources: ['bloqueo.html'],
        matches: ['*://*/*'],
      },
    ],

    // Versión mínima de Chrome: as regras con "requestDomains"
    // necesitan Chrome 101 ou posterior
    minimum_chrome_version: '101',

    // Regras de bloqueo declarativo, xeradas por scripts/build_rules.py.
    // Cada fonte vai nun ficheiro propio para poder activalas por separado.
    declarative_net_request:
    {
      rule_resources:
      [
        {
          id: 'dgoj',
          enabled: true,
          path: 'rules/dgoj.json',
        },
        {
          id: 'hagezi',
          enabled: true,
          path: 'rules/hagezi.json',
        },
        {
          id: 'marcas',
          enabled: true,
          path: 'rules/marcas.json',
        },
      ],
    },
  },
});
