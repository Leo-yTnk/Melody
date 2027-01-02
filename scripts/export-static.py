"""Build an offline single-file Melody using the same stylesheet/script order."""
from pathlib import Path
import hashlib, base64, re, sys
root = Path(__file__).resolve().parent.parent
html = (root / 'index.html').read_text()
hashes = []
def inline_css(match):
    return '<style>\n' + (root / match[1].split('?')[0]).read_text() + '\n</style>'
def inline_js(match):
    code = '\n' + (root / match[1].split('?')[0]).read_text() + '\n'
    if '</script' in code.lower():
        raise ValueError('Unexpected script closing tag')
    hashes.append("'sha256-" + base64.b64encode(hashlib.sha256(code.encode()).digest()).decode() + "'")
    return '<script>' + code + '</script>'
html = re.sub(r'<link rel="stylesheet" href="(\./[^"]+)">', inline_css, html)
html = re.sub(r'<script defer src="(\./[^"]+)"></script>', inline_js, html)
html = html.replace("script-src 'self'", "script-src " + ' '.join(hashes))
out = Path(sys.argv[1]) if len(sys.argv)>1 else root / 'Melody-2.1.0.html'
out.write_text(html, encoding='utf-8')
print(f'{out}: {out.stat().st_size:,} bytes')
