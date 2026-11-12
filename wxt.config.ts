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

    // Permisos necesarios. As regras de bloqueo non precisan permisos
    // sobre as webs (host_permissions): abonda con declarativeNetRequest.
    // Por iso Chrome non avisa ao instalar de que a extensión "pode ler
    // e cambiar todos os teus datos dos sitios web".
    permissions: ['declarativeNetRequest'],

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
