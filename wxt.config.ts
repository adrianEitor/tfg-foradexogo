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

    // Permisos necesarios:
    //   declarativeNetRequest → aplica as regras de bloqueo e a das webs
    //                           que se permiten dinamicamente nas opcións
    //   storage               → garda os datos do control de acceso e os
    //                           axustes
    //   alarms                → avisa cando empeza ou acaba unha pausa
    // storage e alarms non engaden ningún aviso ao instalar.
    permissions: ['declarativeNetRequest', 'storage', 'alarms'],

    // Permiso sobre todas as webs http e https. As regras "redirect"
    // necesítano para levar á páxina de bloqueo (as "block" non), e a
    // análise do contido, para ler as páxinas.
    // Por iso Chrome avisa ao instalar de que a extensión "pode ler e
    // cambiar todos os teus datos dos sitios web".
    host_permissions: ['*://*/*'],

    // A páxina de bloqueo e a icona do overlay teñen que ser accesibles
    // desde as webs: a páxina, porque se non Chrome non deixa que unha
    // regra nin a análise do contido leven a ela; a icona, porque se
    // mostra dentro da web.
    // Consecuencia: unha web pode comprobar se a extensión está
    // instalada intentando cargalas.
    web_accessible_resources:
    [
      {
        resources: ['bloqueo.html', 'icon/96.png'],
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
