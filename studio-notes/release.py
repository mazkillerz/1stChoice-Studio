#!/usr/bin/env python3
"""Release helper. Run it from the repo root.

  python3 studio-notes/release.py <version> <entry.md>                          a small change: joins this month's Small updates
  python3 studio-notes/release.py <version> <entry.md> --release <release.md>   a round: the release with its message for the team
  python3 studio-notes/release.py --release <release.md>                        the round's versions are out already: only add its release

entry.md    the version's '## ...' block for changelog.md ({date} is filled in). Give a card a "short:" line of 10 words or
            fewer when its title isn't already short and plain; that is the line people see.
release.md  one '## <name>' block for releases.md (format: see that file's intro). "{version}" stands for the new version.
            A release with the same id replaces the one that is there, so a round can grow version by version.

Sets VERSION in assets/studio.js and the cache name in sw.js. Nothing is written when something is wrong."""
import sys, re, os, datetime
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import check_releases as C

args = sys.argv[1:]; rel_file = None
if '--release' in args:
    i = args.index('--release')
    if i + 1 >= len(args): sys.exit('Not released: --release needs a file.')
    rel_file = args[i + 1]; del args[i:i + 2]
if len(args) not in ((0, 2) if rel_file else (2,)): sys.exit(__doc__)
v, entry = args if args else (None, None)
LOG, REL = 'studio-notes/changelog.md', 'studio-notes/releases.md'
log, rel, date = open(LOG).read(), open(REL).read(), ''

if v:
    if not re.fullmatch(r'\d+\.\d+\.\d+', v): sys.exit(f'Not released: "{v}" is not a version like 3.77.0.')
    d = datetime.date.today(); date = f"{d.day} {d.strftime('%b')} {d.year}"
    e = open(entry).read().replace('{date}', date).strip() + '\n\n'
    # 3.9.0: an entry without its '## <version> · <date>' heading would land in the hidden intro (3.3.0–3.9.0 did): add it
    if not e.startswith('## '): e = f'## {v} · {date}\n' + e
    if not e.startswith(f'## {v} '): sys.exit(f'Not released: the entry starts with a heading for another version ({e.splitlines()[0]}).')
    # 2.99.0: the entry must use the page's own format (six cards once showed "before: whatsnew/x.jpg" as text)
    bad = [l for l in e.splitlines() if re.match(r'^(before|after):', l, re.I)] + [l for l in e.splitlines() if re.match(r'^type:', l, re.I) and l.split(':', 1)[1].strip().lower() not in ('feature', 'improve', 'fix')]
    for l in e.splitlines():
        m = re.match(r'^!\[(before|after)\]\(([^)]+)\)$', l)
        if m:
            if not os.path.exists(m.group(2)): bad.append(l + '   (no such file)')
            elif os.path.getsize(m.group(2)) > 80 * 1024: bad.append(l + '   (over 80 KB)')
    if bad: sys.exit('Not released. Fix these lines (pictures: ![before](assets/whatsnew/<file>); type: feature | improve | fix):\n  ' + '\n  '.join(bad))
    i = log.index('\n## ') + 1; log = log[:i] + e + log[i:]

if rel_file:
    r = open(rel_file).read().strip().replace('{version}', v or '{version}') + '\n\n'
    new = C.releases(r)
    if len(new) != 1 or not r.startswith('## '): sys.exit('Not released: the release file holds one "## <name>" block.')
    if v and v not in C.expand(new[0].get('versions', ''), [x['version'] for x in C.changelog(log)])[0]: sys.exit(f'Not released: versions: in {rel_file} does not include {v}.')
    if new[0].get('id'):   # the same release, one version further: replace it
        secs = re.split(r'(?m)^(?=## )', rel); rel = ''.join(s for i, s in enumerate(secs) if i == 0 or C.releases(s)[0].get('id') != new[0]['id'])
    i = rel.index('\n## ') + 1; rel = rel[:i] + r + rel[i:]

bad = C.check(log, rel)
if bad: sys.exit('Not released. Fix these first:\n  ' + '\n  '.join(bad))
if v:
    p = 'assets/studio.js'; s = open(p).read()
    s = re.sub(r"const VERSION='[^']+';", f"const VERSION='{v}';", s, count=1); open(p, 'w').write(s)
    p = 'sw.js'; s = open(p).read()
    s = re.sub(r"const VERSION='studio-v[^']+';\s*// Studio [0-9.]+", f"const VERSION='studio-v{v.replace('.', '-')}';   // Studio {v}", s, count=1); open(p, 'w').write(s)
    open(LOG, 'w').write(log)
if rel_file: open(REL, 'w').write(rel)
print('released', v or 'the round', date, 'in', new[0]['name'] if rel_file else "this month's Small updates")
