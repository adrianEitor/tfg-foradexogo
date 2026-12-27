"""
Xera as regras de bloqueo da extensión a partir das listas de data/.

Entradas:
    data/sources/dgoj.txt           dominios dos operadores con licencia (DGOJ)
    data/sources/hagezi_medium.txt  dominios de xogo de Hagezi
    data/brands.txt                 marcas para as expresións regulares
    data/allowlist.txt              dominios que nunca se bloquean

Saídas (regras estáticas de declarativeNetRequest para Chrome):
    public/rules/dgoj.json          dúas regras cos dominios da DGOJ
    public/rules/hagezi.json        dúas regras cos dominios de Hagezi
    public/rules/marcas.json        dúas regras con expresión regular por marca

Uso: python scripts/build_rules.py


COMO BLOQUEAN AS REGRAS
=======================

As regras de dominios usan "requestDomains", que bloquea o dominio
indicado e TODOS os seus subdominios: betfair.es bloquea tamén
www.betfair.es e apuestas.betfair.es.

Cada lista ou marca xera dúas regras, unha por tipo de petición:
    main_frame  a páxina que se abre: redirixe á páxina de bloqueo
                da extensión, que indica que fonte recoñeceu a web
    sub_frame   os iframes: bloquéanse sen máis, para que unha web de
                xogo non se poida mostrar dentro doutra web

Os iframes non se redirixen porque a páxina de bloqueo aparecería
metida nun recadro dentro doutra web, a miúdo nun anuncio.
"""

# Módulos da biblioteca estándar: veñen incluídos con Python
import json                                  # escribir as regras en formato JSON
import re                                    # expresións regulares
from pathlib import Path                     # rutas de ficheiros


# Raíz do repositorio (este script está en scripts/)
RAIZ = Path(__file__).parent.parent

# Listas de dominios: cada unha xera o seu propio ficheiro de regras
FONTES = {
    "dgoj": RAIZ / "data" / "sources" / "dgoj.txt",
    "hagezi": RAIZ / "data" / "sources" / "hagezi_medium.txt",
}

# Marcas para as expresións regulares e dominios que nunca se bloquean
FICHEIRO_MARCAS = RAIZ / "data" / "brands.txt"
FICHEIRO_ALLOWLIST = RAIZ / "data" / "allowlist.txt"

# Carpeta onde se gardan as regras. WXT copia public/ á extensión.
CARPETA_SAIDA = RAIZ / "public" / "rules"

# Páxina de bloqueo da extensión. WXT xera bloqueo.html na raíz da
# extensión a partir de entrypoints/bloqueo/ (compróbase en .output/).
PAXINA_BLOQUEO = "/bloqueo.html"

# Prioridade de cada fonte. Se varias recoñecen a mesma web, Chrome
# aplica a regra de maior prioridade. Con prioridades distintas, a
# páxina de bloqueo indica sempre a mesma fonte: primeiro a lista
# oficial da DGOJ. Con prioridades iguais, Chrome non garante cal gaña.
#
# Non cambia que se bloquea, só a fonte que se mostra. A regra das webs
# permitidas nas opcións (control_acceso/regras.ts) ten prioridade 10:
# estas teñen que ser sempre menores.
# De fonte máis fiable a menos fiable.
PRIORIDADES = {
    "dgoj": 3,
    "hagezi": 2,
    "marcas": 1,
}

# Forma dun dominio válido: partes de letras, números e guións
# separadas por puntos (betfair.es, apuestas.marca.es). Por partes:
#   ^                 o texto empeza aquí
#   [a-z0-9-]+        unha parte: letras, números ou guións (apuestas)
#   (\.[a-z0-9-]+)+   un punto e outra parte, unha ou máis veces (.marca, .es)
#   $                 o texto remata aquí: non pode sobrar nada
#
# Comprobación de seguridade: unha soa entrada mal escrita faría que
# Chrome rexeitase a regra enteira, con toda a lista dentro.
# A r de r"..." deixa as barras \ tal cal para a expresión regular.
DOMINIO_VALIDO = re.compile(r"^[a-z0-9-]+(\.[a-z0-9-]+)+$")

# Forma dunha marca válida: só letras, números e guións (1xbet, 44-aces).
# Así pódese meter directamente na expresión regular sen escapala.
MARCA_VALIDA = re.compile(r"^[a-z0-9-]+$")


def ler_lista(ficheiro):
    """Le un ficheiro de texto e devolve as súas entradas, sen comentarios."""

    # Entradas útiles do ficheiro
    entradas = []

    for linea in ficheiro.read_text(encoding="utf-8").splitlines():

        # Todo o que vai despois de # é un comentario. split("#") parte a
        # liña polo #, [0] colle o anterior e strip() quita os espazos.
        entrada = linea.split("#")[0].strip()

        # Gardar só as liñas que non quedaron baleiras
        if entrada != "":
            entradas.append(entrada)

    return entradas


def normalizar(dominio):
    """Devolve o dominio en minúsculas e en ASCII, ou None se non é válido."""

    # Prevención: as fontes xa veñen limpas, pero así todo queda
    # na mesma forma (minúsculas e punycode) antes de comparar.
    #
    # Os dominios non distinguen maiúsculas: Betfair.es é betfair.es
    dominio = dominio.lower()

    # Os dominios con tiles ou ñ escríbense en punycode, que é como os
    # entende Chrome: españa.es → xn--espaa-rta.es
    # Se a conversión falla (caracteres non permitidos), o dominio non é válido.
    if not dominio.isascii():
        try:
            dominio = dominio.encode("idna").decode("ascii")
        except UnicodeError:
            return None

    # Comprobar que ten a forma dun dominio (DOMINIO_VALIDO)
    if not DOMINIO_VALIDO.match(dominio):
        return None

    return dominio


def preparar_dominios(entradas, nome_fonte):
    """Normaliza os dominios dunha fonte e descarta, avisando, os non válidos."""

    # Conxunto de dominios únicos
    dominios = set()

    for entrada in entradas:
        dominio = normalizar(entrada)

        # normalizar() devolve None se a entrada non é válida.
        # !r mostra a entrada entre comiñas, para que se vexan os espazos.
        if dominio is not None:
            dominios.add(dominio)
        else:
            print(f"  AVISO ({nome_fonte}): descartada a entrada non válida {entrada!r}")

    return dominios


def regras_bloqueo(condicion, nome_fonte, primeiro_id):
    """Crea as dúas regras que bloquean o que recoñece unha condición."""

    prioridade = PRIORIDADES[nome_fonte]

    # main_frame (a páxina que se abre) redirixe á páxina de bloqueo.
    # O parámetro ?fonte= indica que lista recoñeceu a web.
    destino = f"{PAXINA_BLOQUEO}?fonte={nome_fonte}"

    condicion_paxina = dict(condicion)
    condicion_paxina["resourceTypes"] = ["main_frame"]

    redirixir = {
        "id": primeiro_id,
        "priority": prioridade,
        "action": {
            "type": "redirect",
            "redirect": {"extensionPath": destino},
        },
        "condition": condicion_paxina,
    }

    # sub_frame (os iframes) bloquéase sen máis: se se redirixise,
    # a páxina de bloqueo aparecería nun recadro dentro doutra web
    condicion_iframe = dict(condicion)
    condicion_iframe["resourceTypes"] = ["sub_frame"]

    bloquear = {
        "id": primeiro_id + 1,
        "priority": prioridade,
        "action": {"type": "block"},
        "condition": condicion_iframe,
    }

    return [redirixir, bloquear]


def regras_dominios(dominios, nome_fonte):
    """Crea as regras que bloquean todos os dominios dunha lista."""

    # Chrome conta regras, non dominios: a lista de Hagezi enteira
    # ocupa dúas regras (redirixir e bloquear). Os ids só teñen que
    # ser únicos dentro de cada ficheiro de regras.
    condicion = {"requestDomains": sorted(dominios)}

    return regras_bloqueo(condicion, nome_fonte, 1)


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
    # bwinf.de (letras pegadas á marca bwin) nin mybetfair.com (a marca
    # non está ao comezo). Tampouco mira a ruta nin a busca da URL.
    #
    # rf"...": a r fai que as barras \ se escriban tal cal, e a f
    # substitúe {marca} polo nome da marca.
    return rf"^https?://([a-z0-9-]+\.)*{marca}[0-9]*(-[a-z0-9-]*)?\."


def regras_marcas(marcas):
    """Crea dúas regras con expresión regular por cada marca."""

    regras = []

    # enumerate numera as marcas desde 1. Cada regra precisa un id
    # distinto e cada marca ocupa dous seguidos: 1 e 2, 3 e 4...
    for numero, marca in enumerate(marcas, start=1):
        condicion = {"regexFilter": regex_marca(marca)}
        primeiro_id = 2 * numero - 1

        for regra in regras_bloqueo(condicion, "marcas", primeiro_id):
            regras.append(regra)

    return regras


def gardar(nome, regras):
    """Garda unha lista de regras en public/rules/<nome>.json."""

    # Crear a carpeta public/rules/ se aínda non existe
    CARPETA_SAIDA.mkdir(parents=True, exist_ok=True)
    ficheiro = CARPETA_SAIDA / f"{nome}.json"

    # Converter as regras a texto JSON. indent=2 pon un dominio por liña:
    # ao actualizar as listas, git diff mostra só os dominios que entraron
    # ou saíron.
    texto = json.dumps(regras, indent=2)
    ficheiro.write_text(texto + "\n", encoding="utf-8")


def comprobar_allowlist(allowlist, listas, marcas):
    """
    Comproba que cada dominio da allowlist queda realmente desbloqueado.

    Quitalo das listas non abonda en dous casos:

    1. O seu dominio pai segue nunha lista: se ejemplo.com está bloqueado,
       blog.ejemplo.com tamén, porque requestDomains bloquea os subdominios.

    2. Unha marca o recoñece: se betfair está en brands.txt, a súa
       expresión regular bloquea betfair-noticias.com igualmente.

    Só avisa, non o arranxa: así non se cre que un dominio está permitido
    cando Chrome o segue bloqueando.
    """

    for dominio in sorted(allowlist):

        # Caso 1: algún dominio "pai" segue nunha lista.
        # Os pais saen de ir quitando partes pola esquerda:
        # blog.ejemplo.com → ejemplo.com → com
        partes = dominio.split(".")
        pais = []

        for i in range(1, len(partes)):
            pais.append(".".join(partes[i:]))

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
    entradas_allowlist = ler_lista(FICHEIRO_ALLOWLIST)
    allowlist = preparar_dominios(entradas_allowlist, "allowlist")

    # 2. Xerar as regras de cada lista de dominios
    listas = {}

    for nome, ficheiro in FONTES.items():

        # Ler e limpar os dominios da fonte
        entradas = ler_lista(ficheiro)
        dominios = preparar_dominios(entradas, nome)

        # Quitar os dominios da allowlist. Con conxuntos, & dá os que están
        # nos dous (os que se van quitar) e - dá a lista sen eles.
        permitidos = dominios & allowlist
        dominios = dominios - allowlist

        # Comprobación de seguridade: unha lista baleira deixaría de bloquear
        if not dominios:
            raise SystemExit(f"ERRO: a lista {nome} quedou baleira.")

        gardar(nome, regras_dominios(dominios, nome))
        listas[nome] = dominios
        print(f"{nome}: {len(dominios)} dominios ({len(permitidos)} quitados pola allowlist)")

    # 3. Xerar as regras de cada marca. set() quita as repetidas
    #    e sorted() ordénaas alfabeticamente.
    marcas = sorted(set(ler_lista(FICHEIRO_MARCAS)))

    # Parar se algunha marca ten caracteres que romperían a expresión regular
    for marca in marcas:
        if not MARCA_VALIDA.match(marca):
            raise SystemExit(f"ERRO: marca non válida en brands.txt: {marca!r}")

    # O número de regras cóntase en vez de calcularse: así o mensaxe
    # segue sendo correcto aínda que cambie cantas regras xera cada marca
    regras = regras_marcas(marcas)
    gardar("marcas", regras)
    print(f"marcas: {len(marcas)} marcas ({len(regras)} regras)")

    # 4. Dato informativo: dominios que aparecen nas dúas listas
    comuns = listas["dgoj"] & listas["hagezi"]
    print(f"Dominios presentes na DGOJ e en Hagezi á vez: {len(comuns)}")

    # 5. Comprobar que a allowlist cumpre o que promete
    comprobar_allowlist(allowlist, listas, marcas)


# Punto de entrada cando se executa o script directamente
if __name__ == "__main__":
    main()
