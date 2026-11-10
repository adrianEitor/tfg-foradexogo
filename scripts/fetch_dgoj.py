"""
Descarga os dominios dos operadores de xogo con licencia en España.

Fonte: listaxe oficial da Dirección General de Ordenación del Juego (DGOJ).
Resultado: data/sources/dgoj.txt, cun dominio por liña.

Uso: python scripts/fetch_dgoj.py

É normal que tarde: o servidor da DGOJ responde lento.


ESTRUTURA DA WEB DA DGOJ
========================

Estrutura comprobada o luns 9 de novembro de 2026.

A información está repartida en dous niveis de páxinas:

1. Listaxe de operadores (paxinada, 10 operadores por páxina):
   https://www.ordenacionjuego.es/operadores-juego/operadores-licencia/operadores?page=0

   Cada operador é unha fila dunha táboa, co nome ligado á súa ficha:

       <td class="views-field views-field-title">
           <a href="/operadores-juego/operadores-licencia/operadores/betfair-international-spain-sa">
               BETFAIR INTERNATIONAL SPAIN SA
           </a>
       </td>

   Ao final da táboa hai un paxinador. Mentres queden páxinas, inclúe
   unha ligazón á seguinte marcada con rel="next":

       <a href="?page=1" title="Ir a la página siguiente" rel="next">

2. Ficha de cada operador:
   https://www.ordenacionjuego.es/operadores-juego/operadores-licencia/operadores/betfair-international-spain-sa

   Inclúe un bloque "Lista de dominios" coas webs autorizadas do operador.
   Cada dominio é unha ligazón dentro do campo "field--name-field-links":

       <div class="field field--name-field-links ...">
           <h2 class="field__label">Lista de dominios</h2>
           <div class="field__items">
               <div class="field__item"><a href="https://Apuestas.betfair.es">...</a></div>
               <div class="field__item"><a href="https://www.betfair.es">...</a></div>
           </div>
       </div>

   Algúns operadores non teñen este bloque (por exemplo, Loterías y Apuestas
   del Estado); neses casos o script non obtén ningún dominio deles.

Se a DGOJ cambia o deseño da web, hai que revisar os selectores CSS das
funcións obter_fichas_operadores() e obter_dominios().
"""

# Módulos da biblioteca estándar: veñen incluídos con Python
import time                                  # pausas entre peticións
from datetime import date                    # data de execución, para a cabeceira
from pathlib import Path                     # rutas de ficheiros
from urllib.parse import urljoin, urlsplit   # completar URL relativas e extraer o dominio

# Librarías externas: instálanse con scripts/requirements.txt
import requests                              # descargar as páxinas web
from bs4 import BeautifulSoup                # analizar o HTML e buscar elementos nel


# Primeira páxina da listaxe de operadores con licencia
URL_LISTAXE = "https://www.ordenacionjuego.es/operadores-juego/operadores-licencia/operadores"

# Ficheiro de saída, relativo á raíz do repositorio
FICHEIRO_SAIDA = Path(__file__).parent.parent / "data" / "sources" / "dgoj.txt"

# Identificación do script ante o servidor.
# Sen tildes: as cabeceiras HTTP non admiten ben caracteres especiais.
CABECEIRAS = {"User-Agent": "Scraping para un Trabajo de Fin de Grado en Ingenieria Informatica"}

# Pausa entre peticións, en segundos. É unha cortesía co servidor público
# da DGOJ: evita encadear peticións para reducir o risco de bloqueo.
PAUSA = 0.5


def descargar_html(url):
    """Descarga unha páxina e devólvea analizada, lista para buscar elementos."""

    # Petición HTTP. Se o servidor non responde en 30 segundos, falla.
    resposta = requests.get(url, headers=CABECEIRAS, timeout=30)

    # Se o servidor devolve un erro (404, 500...), parar en vez de seguir
    # con datos incorrectos
    resposta.raise_for_status()

    # Pausa de cortesía antes da seguinte petición
    time.sleep(PAUSA)

    # Converter o texto HTML nunha estrutura na que se poden buscar
    # elementos con selectores CSS. "html.parser" é o analizador que
    # inclúe Python, así que non hai que instalar outro.
    return BeautifulSoup(resposta.text, "html.parser")


def obter_fichas_operadores():
    """Percorre todas as páxinas da listaxe e devolve as URL das fichas."""

    # URL das fichas dos operadores
    fichas = []

    # Empezar pola primeira páxina da listaxe
    url = URL_LISTAXE

    # Non sabemos de antemán cantas páxinas hai: lense mentres exista
    # unha ligazón á páxina seguinte
    while url:
        html = descargar_html(url)

        # Ligazóns <a> dentro das celdas <td class="views-field-title">.
        # O href é relativo ("/operadores-juego/..."), polo que urljoin
        # complétao co dominio da DGOJ.
        for ligazon in html.select("td.views-field-title a"):
            fichas.append(urljoin(URL_LISTAXE, ligazon["href"]))

        # Ligazón <a rel="next"> do paxinador. Na última páxina non existe:
        # select_one devolve None, url queda baleira e o bucle remata.
        seguinte = html.select_one('a[rel="next"]')

        if seguinte:
            url = urljoin(URL_LISTAXE, seguinte["href"])
        else:
            url = None

    return fichas


def obter_dominios(url_ficha):
    """Le o bloque "Lista de dominios" da ficha dun operador."""

    html = descargar_html(url_ficha)

    # Ligazóns <a> dentro do bloque <div class="field--name-field-links">.
    # Se o operador non ten ese bloque, a lista queda baleira.
    ligazons = html.select("div.field--name-field-links a")

    # O dominio sae do atributo href de cada ligazón
    dominios = []

    for ligazon in ligazons:
        dominios.append(normalizar(ligazon["href"]))

    return dominios


def normalizar(url):
    """Converte unha URL nun dominio limpo: https://www.Betfair.es/x → betfair.es"""

    # Quitar espazos ao principio e ao final, por se a ligazón
    # da DGOJ está mal escrita
    url = url.strip()

    # Se falta o protocolo (www.betfair.es), engadilo: sen el,
    # urlsplit non recoñece onde está o nome do servidor
    if "://" not in url:
        url = "https://" + url

    # urlsplit separa a URL nas súas partes (protocolo, servidor, ruta...).
    # hostname devolve só o servidor, sen porto e xa en minúsculas.
    dominio = urlsplit(url).hostname

    # Se aínda así non hai servidor, a ligazón non é válida: parar
    # en vez de gardar un dominio incorrecto
    if not dominio:
        raise SystemExit(f"ERRO: ligazón da DGOJ non válida: {url!r}")

    # Quitar o "www." inicial para quedar co dominio principal (betfair.es).
    # requestDomains bloquea ese dominio e todos os seus subdominios
    # (www.betfair.es, apuestas.betfair.es...).
    #
    # Os demais subdominios consérvanse: quitar tamén "apuestas." de
    # apuestas.marca.es bloquearía www.marca.es, que leva ao xornal Marca.
    return dominio.removeprefix("www.")


def gardar(dominios, num_operadores):
    """Garda os dominios ordenados, cunha cabeceira que indica a orixe."""

    # Cabeceira con liñas de comentario (#) para saber de onde e
    # cando saíron os datos
    cabeceira = [
        "# Dominios de operadores de xogo con licencia en España",
        f"# Fonte: {URL_LISTAXE}",
        f"# Data: {date.today().isoformat()}",
        f"# Operadores: {num_operadores}",
        f"# Dominios: {len(dominios)}",
    ]

    # Crear a carpeta data/sources/ se aínda non existe
    FICHEIRO_SAIDA.parent.mkdir(parents=True, exist_ok=True)

    # Dominios en orde alfabética: así, ao actualizar a lista,
    # git diff mostra só os dominios que entraron ou saíron
    lineas = cabeceira + sorted(dominios)
    FICHEIRO_SAIDA.write_text("\n".join(lineas) + "\n", encoding="utf-8")


def main():

    # 1. Obter a URL da ficha de cada operador
    fichas = obter_fichas_operadores()
    print(f"Operadores atopados: {len(fichas)}")

    # 2. Ler os dominios de cada ficha (sen duplicados: bet365.es aparece
    #    en dúas fichas distintas)
    dominios = set()

    for ficha in fichas:
        dominios_operador = obter_dominios(ficha)
        dominios.update(dominios_operador)

        # Mostrar por pantalla que dominios ten cada operador, para poder
        # revisalo. O nome sae do final da URL da ficha.
        nome = ficha.rsplit("/", 1)[-1]

        if dominios_operador:
            texto = ", ".join(dominios_operador)
        else:
            texto = "SEN DOMINIOS"

        print(f"  {nome}: {texto}")

    # 3. Comprobación de seguridade: se a web cambiou e non se atopa nada,
    #    parar con erro. Gardar unha lista baleira desbloquearía a todos
    #    os operadores sen que ninguén se decatase.
    if not fichas or not dominios:
        raise SystemExit("ERRO: non se obtivo ningún operador ou dominio. A web da DGOJ cambiou?")

    # 4. Gardar o resultado en data/sources/dgoj.txt
    gardar(dominios, len(fichas))
    print(f"Gardados {len(dominios)} dominios en {FICHEIRO_SAIDA}")


# Punto de entrada cando se executa o script directamente
if __name__ == "__main__":
    main()
