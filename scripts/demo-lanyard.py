#!/usr/bin/env python3
"""Fabrique demos/lanyard/ à partir du dépôt public lanyard : la version web de l'agenda (artifact/) et events.json.

Usage : python3 scripts/demo-lanyard.py [chemin du dépôt lanyard, par défaut ../lanyard]
On ajoute seulement /assets/demo-store.js (stockage sous « demo:lanyard: »), des repères data-tour et /assets/tour.js.
Les événements sont publics (pages Luma, Meetup…). Le widget de bureau, lui, ne tourne que sur macOS.
"""
import os, shutil, sys

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SOURCE = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(RACINE, '..', 'lanyard'))
CIBLE = os.path.join(RACINE, 'demos', 'lanyard')

def injecter(html, remplacements, nom):
    for avant, apres in remplacements:
        if html.count(avant) != 1:
            sys.exit(f'ÉCHEC — « {avant} » trouvé {html.count(avant)} fois dans {nom} : le dépôt lanyard a changé.')
        html = html.replace(avant, apres)
    return html

COMMUN = [
    ('<link rel="stylesheet" href="lanyard.css">', '<script src="/assets/demo-store.js" data-prefixe="lanyard"></script>\n<link rel="stylesheet" href="lanyard.css">'),
    ('</body>', '<script src="/assets/tour.js"></script>\n</body>'),
]
os.makedirs(CIBLE, exist_ok=True)
for nom, extra in [('index.html', [
        ('<nav class="nav" aria-label="Lanyard">', '<nav class="nav" aria-label="Lanyard" data-tour="menu">'),
        ('<a href="index.html#agenda" data-v="agenda">', '<a href="index.html#agenda" data-v="agenda" data-tour="agenda">'),
        ('<a href="index.html#people" data-v="people">', '<a href="index.html#people" data-v="people" data-tour="reseau">'),
        ('<input class="search" id="q"', '<input class="search" id="q" data-tour="recherche"'),
        ('<main id="main" aria-live="polite">', '<main id="main" aria-live="polite" data-tour="page">'),
    ]), ('talks.html', [])]:
    html = open(os.path.join(SOURCE, 'artifact', nom), encoding='utf-8').read()
    open(os.path.join(CIBLE, nom), 'w', encoding='utf-8').write(injecter(html, COMMUN + extra, nom))
shutil.copy(os.path.join(SOURCE, 'artifact', 'lanyard.css'), CIBLE)
shutil.copy(os.path.join(SOURCE, 'events.json'), CIBLE)
shutil.copy(os.path.join(RACINE, 'sources', 'lanyard-tour.json'), os.path.join(CIBLE, 'tour.json'))
print(f'OK — demos/lanyard/ fabriqué depuis {SOURCE}')
