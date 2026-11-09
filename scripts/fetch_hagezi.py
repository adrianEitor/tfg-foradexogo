"""
Descarga a lista de dominios de xogo de Hagezi (variante medium).

Fonte: https://github.com/hagezi/dns-blocklists (licencia GPL-3.0)
Resultado: data/sources/hagezi_medium.txt, cun dominio por liña.

Uso: python scripts/fetch_hagezi.py


FORMATO DA LISTA DE HAGEZI
==========================

Formato comprobado o luns 9 de novembro de 2026.

É un ficheiro de texto plano. Comeza cunha cabeceira de comentarios (#)
con información sobre a lista, e despois un dominio por liña:

    # Title: HaGeZi's Gambling medium - blocks gambling content!
    # Version: 2026.1109.0904.23
    # Syntax: Domains (without subdomains)
    # Number of entries: 144544
    # ...
    v8v1.021td.com
    images.0998455.com
    ...

Úsase o formato "wildcard": cada entrada cobre tamén todos os seus
subdominios, igual que fai "requestDomains" na extensión.

A propia cabeceira indica "# Syntax: Domains (without subdomains)": non
hai subdominios redundantes nin www. (comprobado o luns 9 de novembro
de 2026). Por iso a lista úsase tal cal, sen limpar nada.
"""

from datetime import date
from pathlib import Path

import requests


# Variante da lista: "mini", "medium" ou "completa".
# Usamos a medium; poderíase posteriormente facer unha comparativa entre elas.
VARIANTE = "medium"

# Nome do ficheiro en Hagezi. A lista completa non leva a variante
# no nome: gambling-onlydomains.txt fronte a gambling.medium-onlydomains.txt
NOME_HAGEZI = "gambling" if VARIANTE == "completa" else f"gambling.{VARIANTE}"

# URL do ficheiro en bruto (raw) no repositorio de Hagezi
URL_LISTA = (
    "https://raw.githubusercontent.com/hagezi/dns-blocklists/main/"
    f"wildcard/{NOME_HAGEZI}-onlydomains.txt"
)

# Ficheiro de saída, relativo á raíz do repositorio
FICHEIRO_SAIDA = Path(__file__).parent.parent / "data" / "sources" / f"hagezi_{VARIANTE}.txt"

# Identificación do script ante o servidor
CABECEIRAS = {"User-Agent": "Scraping para un Trabajo de Fin de Grado en Ingenieria Informatica"}


def descargar_lista():
    """Descarga a lista e sepáraa en cabeceira (comentarios) e dominios."""

    resposta = requests.get(URL_LISTA, headers=CABECEIRAS, timeout=60)
    resposta.raise_for_status()

    cabeceira = []
    dominios = []

    # As liñas que comezan por # son a cabeceira; o resto, dominios.
    # As liñas baleiras ignóranse.
    for linea in resposta.text.splitlines():
        linea = linea.strip()

        if linea.startswith("#"):
            cabeceira.append(linea)
        elif linea:
            dominios.append(linea)

    return cabeceira, dominios


def entradas_declaradas(cabeceira):
    """Le o número de dominios que Hagezi indica na súa cabeceira."""

    # Busca a liña "# Number of entries: 144544" e devolve o número
    for linea in cabeceira:
        if linea.startswith("# Number of entries:"):
            return int(linea.split(":")[1])

    return None


def gardar(cabeceira, dominios):
    """Garda os dominios ordenados, coa cabeceira orixinal de Hagezi."""

    # Engadir dúas liñas propias: de onde e cando se descargou.
    # A cabeceira de Hagezi consérvase porque leva a versión e a licencia.
    cabeceira = [
        f"# Descargado de: {URL_LISTA}",
        f"# Data de descarga: {date.today().isoformat()}",
        "#",
    ] + cabeceira

    # Crear a carpeta data/sources/ se aínda non existe
    FICHEIRO_SAIDA.parent.mkdir(parents=True, exist_ok=True)

    # Ordenar alfabeticamente, igual que dgoj.txt. A orde non afecta ao
    # bloqueo, pero así, ao actualizar a lista, git diff mostra só os
    # dominios que entraron ou saíron
    lineas = cabeceira + sorted(dominios)
    FICHEIRO_SAIDA.write_text("\n".join(lineas) + "\n", encoding="utf-8")


def main():

    # 1. Descargar a lista
    cabeceira, dominios = descargar_lista()
    print(f"Dominios descargados: {len(dominios)}")

    # 2. Comprobacións de seguridade.
    #    Unha lista baleira desbloquearía todo sen que ninguén se decatase.
    if not dominios:
        raise SystemExit("ERRO: a lista de Hagezi está baleira.")

    #    Se o número non coincide co que declara Hagezi, a descarga
    #    quedou incompleta ou o formato cambiou.
    declaradas = entradas_declaradas(cabeceira)

    if declaradas != len(dominios):
        raise SystemExit(f"ERRO: Hagezi declara {declaradas} dominios, pero descargáronse {len(dominios)}.")

    # 3. Gardar o resultado
    gardar(cabeceira, dominios)
    print(f"Gardados {len(dominios)} dominios en {FICHEIRO_SAIDA}")


# Executar main() só cando se lanza o script directamente
# (non cando outro script o importa)
if __name__ == "__main__":
    main()
