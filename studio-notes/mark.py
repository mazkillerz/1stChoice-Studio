#!/usr/bin/env python3
"""python3 studio-notes/mark.py <row#> <status> [new candidate text] -- log line via: --log "text" """
import sys, re
p='studio-notes/marathon.md'; s=open(p).read().split('\n')
args=sys.argv[1:]; log=None
if '--log' in args: i=args.index('--log'); log=args[i+1]; args=args[:i]+args[i+2:]
n,st=args[0],args[1]; cand=args[2] if len(args)>2 else None
for i,l in enumerate(s):
    if l.startswith('| '+n+' | '):
        c=l.split(' | '); 
        if cand: c[3]=cand
        c[4]=st+' |'; s[i]=' | '.join(c)
if log:
    j=s.index('(newest first; one line per session: version, what shipped, suite, merged?)')
    s.insert(j+1,'- '+log)
open(p,'w').write('\n'.join(s))
