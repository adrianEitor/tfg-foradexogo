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

    // Permisos necesarios
    permissions: ['declarativeNetRequest'],

    // Regras de bloqueo declarativo
    declarative_net_request:
    {
      rule_resources:
      [
        {
          id: 'ruleset_1',
          enabled: true,
          path: 'rules.json',
        },
      ],
    },
  },
});
