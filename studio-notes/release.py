#!/usr/bin/env python3
"""Marathon release helper: python3 studio-notes/release.py <version> <entry-file>
Sets VERSION in assets/studio.js, the cache name in sw.js, and puts the entry file's text (a '## ...' block)
at the top of studio-notes/changelog.md. The entry's date is filled in when it says {date}."""
import sys, re, datetime
v, entry = sys.argv[1], sys.argv[2]
d = datetime.date.today(); date = f"{d.day} {d.strftime('%b')} {d.year}"
e = open(entry).read().replace('{date}', date).strip() + '\n\n'
# 2.99.0: the entry must use the page's own format (six cards once showed "before: whatsnew/x.jpg" as text)
bad = [l for l in e.splitlines() if re.match(r'^(before|after):', l, re.I)] + [l for l in e.splitlines() if re.match(r'^type:', l, re.I) and l.split(':', 1)[1].strip().lower() not in ('feature', 'improve', 'fix')]
for l in e.splitlines():
    m = re.match(r'^!\[(before|after)\]\(([^)]+)\)$', l)
    if m:
        import os
        if not os.path.exists(m.group(2)): bad.append(l + '   (no such file)')
        elif os.path.getsize(m.group(2)) > 80 * 1024: bad.append(l + '   (over 80 KB)')
if bad: sys.exit('Not released. Fix these lines (pictures: ![before](assets/whatsnew/<file>); type: feature | improve | fix):\n  ' + '\n  '.join(bad))
p = 'assets/studio.js'; s = open(p).read()
s = re.sub(r"const VERSION='[^']+';", f"const VERSION='{v}';", s, count=1); open(p, 'w').write(s)
p = 'sw.js'; s = open(p).read()
s = re.sub(r"const VERSION='studio-v[^']+';\s*// Studio [0-9.]+", f"const VERSION='studio-v{v.replace('.', '-')}';   // Studio {v}", s, count=1); open(p, 'w').write(s)
p = 'studio-notes/changelog.md'; s = open(p).read()
i = s.index('\n## ') + 1
open(p, 'w').write(s[:i] + e + s[i:])
print('released', v, date)
