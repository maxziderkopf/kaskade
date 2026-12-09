"""KASKADE – baut aus den Einzeldateien eine einzige HTML-Datei (dist/Kaskade.html).
Die läuft per Doppelklick, auch ohne Internet.   Start:  python build.py"""
import pathlib
import re

ROOT = pathlib.Path(__file__).parent
html = (ROOT / 'index.html').read_text(encoding='utf-8')


def inline_css(m):
    css = (ROOT / m.group(1)).read_text(encoding='utf-8')
    return '<style>\n' + css + '\n</style>'


def inline_js(m):
    js = (ROOT / m.group(1)).read_text(encoding='utf-8')
    assert '</script' not in js.lower(), m.group(1) + ' enthält </script>'
    return '<script>\n' + js + '\n</script>'


html = re.sub(r'<!-- pwa:.*?<!-- /pwa -->\s*', '', html, flags=re.S)  # Handy-App-Teile brauchen Extra-Dateien
assert 'manifest.webmanifest' not in html
html = re.sub(r'<link rel="stylesheet" href="(css/[^"]+)">', inline_css, html)
html = re.sub(r'<script src="(js/[^"]+)"></script>', inline_js, html)
assert 'src="js/' not in html and 'href="css/' not in html

out = ROOT / 'dist' / 'Kaskade.html'
out.parent.mkdir(exist_ok=True)
out.write_text(html, encoding='utf-8')
print(f'{out}  ({len(html) // 1024} KB)')
