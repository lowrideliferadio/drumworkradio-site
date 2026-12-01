#!/usr/bin/env python3
"""Keeps the self-contained stream/ folder in step with the main site's shared files.
(stream/ is meant to be copyable into its own repo for stream.drumworkradio.com.)
Run from the repo root:  python3 tools/sync-stream.py"""
import shutil, os
pairs = [('css/style.css', 'stream/css/style.css'), ('js/theme.js', 'stream/js/theme.js')]
for a, b in pairs:
    shutil.copyfile(a, b); print('copied', a, '->', b)
os.makedirs('stream/assets/fonts', exist_ok=True)
for f in os.listdir('assets/fonts'):
    shutil.copyfile('assets/fonts/' + f, 'stream/assets/fonts/' + f)
print('fonts synced')
