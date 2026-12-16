#!/usr/bin/env python3
"""Setzt ?v=<hash> an alle JS/CSS-Verweise, damit Browser nach einem Update keine alten Dateien mischen.
Vor jedem Commit ausführen: python3 tools/stamp.py"""
import hashlib, pathlib, re
root = pathlib.Path(__file__).resolve().parent.parent
files = sorted(list(root.glob('js/*.js')) + list(root.glob('css/*.css')))
strip = lambda s: re.sub(r'\?v=[0-9a-f]+', '', s)
h = hashlib.sha1(b''.join(strip(f.read_text(encoding='utf-8')).encode() for f in files)).hexdigest()[:8]
for f in list(root.glob('js/*.js')) + list(root.glob('*.html')):
    s = strip(f.read_text(encoding='utf-8'))
    s = re.sub(r"""(from\s+['"]\./[\w-]+\.js)(['"])""", rf"\1?v={h}\2", s)
    s = re.sub(r"""(import\(['"]\./[\w-]+\.js)(['"])""", rf"\1?v={h}\2", s)
    s = re.sub(r"""((?:src|href)="(?:js|css)/[\w-]+\.(?:js|css))(")""", rf"\1?v={h}\2", s)
    f.write_text(s, encoding='utf-8')
print('version', h)
