#!/usr/bin/env python3
"""Checks What's New: python3 studio-notes/check_releases.py [changelog.md] [releases.md] [--list]
Every version belongs to one release (or to its month's Small updates), every line people see is 12 words or fewer,
and every round has a message for the team. release.py and tests/releases.mjs run the same check."""
import re, sys, os

MAX_LINE = 12      # words in one change line (aim for 10)
MAX_LEAD = 8       # words under a release's name (one line on a phone)
MAX_TEAM = 75      # words in a WhatsApp message (about 10 seconds to read)
KEYS = r'^(id|versions|small|lead|team|team-ar):\s*(.*)$'

def key(v): return tuple(int(x) for x in v.split('.'))

def changelog(text):
    """[{version, date, cards: [{title, short}]}], newest first"""
    out = []
    for sec in re.split(r'(?m)^## ', text)[1:]:
        head, *rest = sec.split('\n'); body = '\n'.join(rest)
        ver, _, date = head.partition(' · ')
        cards = []
        for c in re.split(r'(?m)^### ', body)[1:]:
            m = re.search(r'(?mi)^short:\s*(.+)$', c)
            cards.append({'title': c.split('\n')[0].strip(), 'short': m.group(1).strip() if m else ''})
        out.append({'version': ver.strip(), 'date': date.strip(), 'cards': cards})
    return out

def releases(text):
    """[{name, id, versions, small, lead, team, team-ar}] in file order; text above the first '## ' is the intro"""
    out = []
    for sec in re.split(r'(?m)^## ', text)[1:]:
        lines = sec.rstrip().split('\n'); r = {'name': lines[0].strip()}; cur = None
        for l in lines[1:]:
            m = re.match(KEYS, l)
            if m:
                k, val = m.groups(); r[k] = val.strip(); cur = k if k.startswith('team') else None
            elif cur: r[cur] += '\n' + l.rstrip()
        for k in ('team', 'team-ar'):
            if k in r: r[k] = r[k].strip()
        out.append(r)
    return out

def expand(spec, known):
    """'1.2.0–1.4.0, 1.6.0' -> the changelog versions it covers, and what is wrong with it"""
    got, bad = [], []
    for part in [p.strip() for p in spec.split(',') if p.strip()]:
        ends = [e.strip() for e in re.split(r'[–—-]', part)]
        if len(ends) > 2 or not all(re.fullmatch(r'\d+(\.\d+)+', e) for e in ends): bad.append(f'"{part}" is not a version or a range'); continue
        for e in ends:
            if e not in known: bad.append(f'{e} is not in the changelog')
        lo, hi = sorted((key(ends[0]), key(ends[-1])))
        got += [v for v in known if lo <= key(v) <= hi]
    return got, bad

def words(t): return len([w for w in t.split() if re.search(r'\w', w)])

def message(t, who, arabic=False):
    bad, lines = [], [l for l in t.split('\n')]
    if not re.fullmatch(r'\*[^*]+\*', lines[0].strip()): bad.append(f'{who}: the first line is the title, in *bold*')
    tests = [l for l in lines if l.startswith('- ')]
    bullets = [l for l in lines[1:] if l.strip() and not l.startswith('- ') and not re.match(r'[\w«"“(]', l)]
    if not 3 <= len(bullets) <= 4: bad.append(f'{who}: {len(bullets)} highlights that start with an emoji (3 or 4)')
    if not arabic and not any(l.strip() == 'Please test:' for l in lines): bad.append(f'{who}: no "Please test:" line')
    if not 2 <= len(tests) <= 3: bad.append(f'{who}: {len(tests)} things to test (2 or 3)')
    if words(t) > MAX_TEAM: bad.append(f'{who}: {words(t)} words ({MAX_TEAM} at most)')
    return bad

def check(log_text, rel_text):
    """a list of problems in plain words; empty when all is well"""
    log, rels, bad = changelog(log_text), releases(rel_text), []
    known = [v['version'] for v in log]
    for v in sorted({v for v in known if known.count(v) > 1}): bad.append(f'{v} is in the changelog twice')
    for v in log:
        for c in v['cards']:
            line = c['short'] or c['title']; n = words(line)
            if n > MAX_LINE: bad.append(f'{v["version"]}: "{line}" is {n} words; add "short: <10 words or fewer>" under its title')
    claimed, ids = {}, set()
    for r in rels:
        who = f'"{r["name"]}"'
        if 'small' in r:
            if not re.fullmatch(r'\d{4}-\d\d', r['small']): bad.append(f'{who}: small: is a month, like 2026-12')
            if 'versions' in r: bad.append(f'{who}: small updates find their versions by themselves; leave versions: out')
            if not r.get('team'): bad.append(f'{who}: an entry for small updates only holds a message, so it needs team:')
        else:
            i = r.get('id', '')
            if not re.fullmatch(r'[a-z0-9]+(-[a-z0-9]+)*', i) or i.startswith('small-'): bad.append(f'{who}: needs an id: small letters, numbers and dashes, not starting with small-')
            if i in ids: bad.append(f'{who}: the id {i} is used twice')
            ids.add(i)
            if not r.get('lead'): bad.append(f'{who}: needs a lead: line')
            elif words(r['lead']) > MAX_LEAD: bad.append(f'{who}: the lead is {words(r["lead"])} words ({MAX_LEAD} at most)')
            if not r.get('team'): bad.append(f'{who}: a round needs its message for the team (team:)')
            got, wrong = expand(r.get('versions', ''), known); bad += [f'{who}: {w}' for w in wrong]
            if not got and not wrong: bad.append(f'{who}: has no versions')
            for v in got:
                if v in claimed: bad.append(f'{v} is in two releases: {claimed[v]} and {who}')
                claimed[v] = who
        if r.get('team'): bad += message(r['team'], who)
        if r.get('team-ar'): bad += message(r['team-ar'], who + ' (Arabic)', True)
    return bad

if __name__ == '__main__':
    here = os.path.dirname(os.path.abspath(__file__)); args = [a for a in sys.argv[1:] if not a.startswith('--')]
    a = open(args[0] if args else here + '/changelog.md').read(); b = open(args[1] if len(args) > 1 else here + '/releases.md').read()
    log, rels = changelog(a), releases(b)
    if '--list' in sys.argv:
        known = [v['version'] for v in log]; left = {v['version']: len(v['cards']) for v in log}; dates = {v['version']: v['date'] for v in log}
        for r in rels:
            got = sorted(expand(r.get('versions', ''), known)[0], key=known.index)
            print(f'{sum(left.pop(v, 0) for v in got):4} changes  {len(got):3} versions  {r["name"]}  ({dates[got[-1]]} – {dates[got[0]]}, message {words(r.get("team", ""))} words)' if got else f'     {r["name"]}')
        print(f'{sum(left.values()):4} changes  {len(left):3} versions  in small updates: {", ".join(left) or "none"}')
    bad = check(a, b)
    if bad: sys.exit('What\'s New needs a fix:\n  ' + '\n  '.join(bad))
    print(f"What's New is fine: {len(log)} versions, {sum(len(v['cards']) for v in log)} changes, {len(rels)} releases written")
