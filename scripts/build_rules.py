"""
Xera as regras de bloqueo da extensión a partir das listas de data/.

Entradas:
    data/sources/dgoj.txt           dominios dos operadores con licencia (DGOJ)
    data/sources/hagezi_medium.txt  dominios de xogo de Hagezi
    data/brands.txt                 marcas para as expresións regulares
    data/allowlist.txt              dominios que nunca se bloquean

Saídas (regras estáticas de declarativeNetRequest para Chrome):
    public/rules/dgoj.json          unha regra cos dominios da DGOJ
    public/rules/hagezi.json        unha regra cos dominios de Hagezi
    public/rules/marcas.json        unha regra con expresión regular por marca

Uso: python scripts/build_rules.py


COMO BLOQUEAN AS REGRAS
=======================

As regras de dominios usan "requestDomains", que bloquea o dominio
indicado e TODOS os seus subdominios: betfair.es bloquea tamén
www.betfair.es e apuestas.betfair.es.

Bloquéanse dous tipos de peticións:
    main_frame  a páxina que se abre
    sub_frame   os iframes, para que unha web de xogo non se poida
                mostrar dentro doutra web que non estea nas listas
"""

import json
import re
from pathlib import Path


# Raíz do repositorio (este script está en scripts/)
RAIZ = Path(__file__).parent.parent

# Listas de dominios: cada unha xera o seu propio ficheiro de regras
FONTES = {
    "dgoj": RAIZ / "data" / "sources" / "dgoj.txt",
    "hagezi": RAIZ / "data" / "sources" / "hagezi_medium.txt",
}

FICHEIRO_MARCAS = RAIZ / "data" / "brands.txt"
FICHEIRO_ALLOWLIST = RAIZ / "data" / "allowlist.txt"

# Carpeta onde se gardan as regras. WXT copia public/ á extensión.
CARPETA_SAIDA = RAIZ / "public" / "rules"

# Tipos de petición que se bloquean
TIPOS = ["main_frame", "sub_frame"]

# Forma dun dominio válido: partes de letras, números e guións
# separadas por puntos (betfair.es, apuestas.marca.es)
DOMINIO_VALIDO = re.compile(r"^[a-z0-9-]+(\.[a-z0-9-]+)+$")

# Forma dunha marca válida: só letras, números e guións (1xbet, 44-aces).
# Así pódese meter directamente na expresión regular sen escapala.
MARCA_VALIDA = re.compile(r"^[a-z0-9-]+$")


def ler_lista(ficheiro):
    """Le un ficheiro de texto e devolve as súas entradas, sen comentarios."""

    entradas = []

    for linea in ficheiro.read_text(encoding="utf-8").splitlines():

        # Todo o que vai despois de # é un comentario
        entrada = linea.split("#")[0].strip()

        if entrada:
            entradas.append(entrada)

    return entradas


def normalizar(dominio):
    """Devolve o dominio en minúsculas e en ASCII, ou None se non é válido."""

    dominio = dominio.lower()

    # Os dominios con tiles ou ñ escríbense en punycode, que é como os
    # entende Chrome: españa.es → xn--espaa-rta.es
    if not dominio.isascii():
        try:
            dominio = dominio.encode("idna").decode("ascii")
        except UnicodeError:
            return None

    if not DOMINIO_VALIDO.match(dominio):
        return None

    return dominio


def preparar_dominios(entradas, nome_fonte):
    """Normaliza os dominios dunha fonte e descarta, avisando, os non válidos."""

    # Un set (conxunto) elimina os duplicados por si só
    dominios = set()

    for entrada in entradas:
        dominio = normalizar(entrada)

        if dominio:
            dominios.add(dominio)
        else:
            print(f"  AVISO ({nome_fonte}): descartada a entrada non válida {entrada!r}")

    return dominios


def regra_dominios(dominios):
    """Crea unha regra que bloquea todos os dominios dunha lista."""

    return {
        "id": 1,
        "priority": 1,
        "action": {"type": "block"},
        "condition": {
            "requestDomains": sorted(dominios),
            "resourceTypes": TIPOS,
        },
    }


def regex_marca(marca):
    """Expresión regular que recoñece unha marca e as súas variantes."""

    # Por partes, coa marca betfair como exemplo:
    #   ^https?://         a URL empeza por http:// ou https://
    #   ([a-z0-9-]+\.)*    subdominios opcionais diante (www., d1., casino.)
    #   betfair            a marca, ao comezo dunha parte do dominio
    #   [0-9]*             números opcionais (betfair1, betfair100)
    #   (-[a-z0-9-]*)?     opcionalmente, un guión e o que siga (betfair-de)
    #   \.                 un punto: aí remata esa parte do dominio
    #
    # Bloquea betfair1.es, d1.betfair100.com ou betfair-de.com, pero non
    # betfairytale.com (letras pegadas á marca) nin mybetfair.com (a marca
    # non está ao comezo). Tampouco mira a ruta nin a busca da URL.
    return rf"^https?://([a-z0-9-]+\.)*{marca}[0-9]*(-[a-z0-9-]*)?\."


def regras_marcas(marcas):
    """Crea unha regra con expresión regular por cada marca."""

    regras = []

    for numero, marca in enumerate(marcas, start=1):
        regras.append({
            "id": numero,
            "priority": 1,
            "action": {"type": "block"},
            "condition": {
                "regexFilter": regex_marca(marca),
                "resourceTypes": TIPOS,
            },
        })

    return regras


def gardar(nome, regras):
    """Garda unha lista de regras en public/rules/<nome>.json."""

    CARPETA_SAIDA.mkdir(parents=True, exist_ok=True)
    ficheiro = CARPETA_SAIDA / f"{nome}.json"

    # indent=2 pon un dominio por liña: ao actualizar as listas,
    # git diff mostra só os dominios que entraron ou saíron
    texto = json.dumps(regras, indent=2, ensure_ascii=False)
    ficheiro.write_text(texto + "\n", encoding="utf-8")


def comprobar_allowlist(allowlist, listas, marcas):
    """
    Avisa se un dominio da allowlist vai seguir bloqueado.

    Quitar un dominio das listas non abonda en dous casos:

    1. Se colga dun dominio bloqueado. Se ejemplo.com está nunha lista,
       blog.ejemplo.com tamén queda bloqueado, porque requestDomains
       bloquea os subdominios.

    2. Se o recoñece unha marca. Se betfair está en brands.txt,
       betfair-noticias.com bloquéase pola súa expresión regular,
       que non é unha lista da que se poida quitar nada.

    O script non o arranxa: só avisa, para decidir que facer (por
    exemplo, engadir á extensión unha regra que o permita).
    """

    for dominio in sorted(allowlist):

        # Caso 1: algún dominio "pai" (ejemplo.com para blog.ejemplo.com)
        # segue nunha lista
        partes = dominio.split(".")
        pais = [".".join(partes[i:]) for i in range(1, len(partes))]

        for nome, dominios in listas.items():
            for pai in pais:
                if pai in dominios:
                    print(f"  AVISO: {dominio} está na allowlist, pero segue bloqueado por {pai} ({nome})")

        # Caso 2: algunha marca recoñece o dominio
        for marca in marcas:
            if re.match(regex_marca(marca), f"https://{dominio}/"):
                print(f"  AVISO: {dominio} está na allowlist, pero segue bloqueado pola marca {marca}")


def main():

    # 1. Ler a allowlist
    allowlist = preparar_dominios(ler_lista(FICHEIRO_ALLOWLIST), "allowlist")

    # 2. Xerar unha regra por cada lista de dominios
    listas = {}

    for nome, ficheiro in FONTES.items():
        dominios = preparar_dominios(ler_lista(ficheiro), nome)

        # Quitar os dominios da allowlist
        permitidos = dominios & allowlist
        dominios = dominios - allowlist

        # Comprobación de seguridade: unha lista baleira deixaría de bloquear
        if not dominios:
            raise SystemExit(f"ERRO: a lista {nome} quedou baleira.")

        gardar(nome, [regra_dominios(dominios)])
        listas[nome] = dominios
        print(f"{nome}: {len(dominios)} dominios ({len(permitidos)} quitados pola allowlist)")

    # 3. Xerar unha regra por cada marca.
    #    set() elimina as marcas repetidas por erro en brands.txt
    #    e sorted() ordénaas, para non crear dúas regras iguais
    marcas = sorted(set(ler_lista(FICHEIRO_MARCAS)))

    for marca in marcas:
        if not MARCA_VALIDA.match(marca):
            raise SystemExit(f"ERRO: marca non válida en brands.txt: {marca!r}")

    gardar("marcas", regras_marcas(marcas))
    print(f"marcas: {len(marcas)} regras con expresión regular")

    # 4. Dato informativo: dominios que aparecen nas dúas listas
    comuns = listas["dgoj"] & listas["hagezi"]
    print(f"Dominios presentes na DGOJ e en Hagezi á vez: {len(comuns)}")

    # 5. Comprobar que a allowlist cumpre o que promete
    comprobar_allowlist(allowlist, listas, marcas)


# Executar main() só cando se lanza o script directamente
# (non cando outro script o importa)
if __name__ == "__main__":
    main()
