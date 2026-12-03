"""Build the French, English and Arabic pages from i18n/index.html and i18n/studio.html.

Run `python i18n/build.py` after editing a source page or strings.txt. It stops if a French text has no translation.
"""
import re
import sys
from pathlib import Path

HERE = Path(__file__).parent
ROOT = HERE.parent
SITE = "https://chaams.github.io"
LANGS = {"fr": ("", "Français"), "en": ("/en", "English"), "ar": ("/ar", "العربية")}
PAGES = {"index.html": "/", "studio.html": "/studio/"}
ARABIC_FONT = ('<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600&display=swap" '
               'rel="stylesheet">\n')
TOKENS = re.compile(r"(<script.*?</script>|<!--.*?-->|<[^>]+>)", re.S)
NO_LETTER = re.compile(r"(?:&\w+;|[\W\d_])*$")
VOID = ("img", "meta", "link", "br", "input")
IN_SCRIPT = "parcours critique"


def strings():
    table = {}
    for number, line in enumerate((HERE / "strings.txt").read_text(encoding="utf-8").splitlines(), 1):
        if line and not line.startswith("#"):
            cells = [cell.strip() for cell in line.split("¦")]
            if len(cells) not in (1, 3):
                sys.exit(f"strings.txt:{number}: 1 text (same everywhere) or 3 expected, {len(cells)} found")
            table[cells[0]] = dict(zip(("fr", "en", "ar"), cells if len(cells) == 3 else cells * 3))
    return table


def translate(html, lang, table, used):
    missing, output, stack = [], [], []

    def lookup(text, optional=False):
        key = " ".join(text.split())
        if key in table:
            used.add(key)
            lead, tail = text[:len(text) - len(text.lstrip())], text[len(text.rstrip()):]
            new = table[key][lang]
            if new.startswith("⌫"):  # no space before it in this language
                lead, new = "", new[1:]
            return lead + new.replace("␣", " ") + tail
        if not optional and not NO_LETTER.match(key):
            missing.append(key)
        return text

    for token in TOKENS.split(html):
        if token.startswith("<script"):
            token = token.replace(IN_SCRIPT, table[IN_SCRIPT][lang])
        elif token.startswith("</"):
            stack.pop()
        elif token.startswith("<") and not token.startswith("<!"):
            name = re.match(r"<(\w+)", token)[1]
            if name not in VOID and not token.endswith("/>"):
                stack.append(token)
            token = re.sub(r'((?:aria-label|alt)=")([^"]+)', lambda m: m[1] + lookup(m[2]), token)
            if 'name="description"' in token:
                token = re.sub(r'(content=")([^"]+)', lambda m: m[1] + lookup(m[2]), token)
            if name == "html":
                direction = ' dir="rtl"' if lang == "ar" else ""
                token = f'<html lang="{lang}"{direction} data-theme="dark">'
            if name == "a":  # links between pages stay in the same language
                token = re.sub(r'href="/(?=["#]|studio/")', f'href="{LANGS[lang][0]}/', token)
        elif token.strip() and not token.startswith("<!"):
            free = any('class="code"' in t or 'class="tags' in t or "data-ltr" in t for t in stack)
            token = lookup(token, optional=free)
            if lang != "fr":
                token = re.sub(r"(?<=\d)\s%", "%", token)
            if lang == "ar":  # keep the + after the C, and NO-GO on one line
                token = token.replace("C++", "C++&lrm;")
                if not free:
                    token = token.replace("NO-GO", '<span style="white-space:nowrap">NO-GO</span>')
        if lang != "fr":
            token = re.sub(r'data-s="\s%"', 'data-s="%"', token)
        output.append(token)
    if missing:
        sys.exit(f"{lang}: no translation for\n" + "\n".join(sorted(set(missing))))
    return "".join(output)


def switch(route, current):
    links = []
    for lang, (prefix, name) in LANGS.items():
        here = ' aria-current="true"' if lang == current else ""
        label = "ع" if lang == "ar" else lang.upper()
        links.append(f'<a href="{prefix}{route}" lang="{lang}" hreflang="{lang}" aria-label="{name}"{here}>{label}</a>')
    return '<div class="langs">' + "".join(links) + "</div>"


def head(route, current):
    lines = [f'<link rel="alternate" hreflang="{lang}" href="{SITE}{prefix}{route}">\n'
             for lang, (prefix, _) in LANGS.items()]
    lines.append(f'<link rel="alternate" hreflang="x-default" href="{SITE}{route}">\n')
    lines.append(f'<link rel="canonical" href="{SITE}{LANGS[current][0]}{route}">\n')
    return "".join(lines) + (ARABIC_FONT if current == "ar" else "")


def main():
    table, used = strings(), {IN_SCRIPT}
    for source, route in PAGES.items():
        html = (HERE / source).read_text(encoding="utf-8")
        html = re.sub(r"<!--anim (\w+)-->\n", lambda m: (HERE / "anim" / f"{m[1]}.html").read_text(encoding="utf-8"), html)
        for lang, (prefix, _) in LANGS.items():
            page = translate(html, lang, table, used)
            page = page.replace("<!--langs-->", switch(route, lang)).replace("<!--alternates-->\n", head(route, lang))
            page = page.replace("{lang}", lang)
            target = ROOT / f"{prefix}{route}index.html".lstrip("/")
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(page, encoding="utf-8", newline="\n")
            print(target.relative_to(ROOT).as_posix())
    unused = sorted(set(table) - used)
    if unused:
        print("unused in strings.txt:", *unused, sep="\n  ")


if __name__ == "__main__":
    main()
