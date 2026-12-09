#!/usr/bin/env python3
"""Fabrique demos/major/ à partir du dépôt public major (données fictives uniquement).

Usage : python3 scripts/demo-major.py [chemin du dépôt major, par défaut ../major]
Le code de l'appli n'est pas modifié : on ajoute seulement /assets/demo-store.js (stockage sous « demo:major: »),
des repères data-tour pour la visite guidée et /assets/tour.js. Toute injection qui ne trouve pas sa cible arrête le script.
"""
import os, shutil, sys

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SOURCE = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(RACINE, '..', 'major'))
CIBLE = os.path.join(RACINE, 'demos', 'major')

html = open(os.path.join(SOURCE, 'index-v2.html'), encoding='utf-8').read()

REMPLACEMENTS = [
    ('<script src="study-data.js"></script>', '<script src="/assets/demo-store.js" data-prefixe="major"></script>\n<script src="study-data.js"></script>'),
    ('Digital Strategy · EM Normandie', 'Digital Strategy · démo'),
    ('<em>Baptiste</em>', "<em>' + (window.demoPrenom || 'guest') + '</em>"),  # compte de démo : on salue le visiteur
    ('<aside class="sidebar">', '<aside class="sidebar" data-tour="menu">'),
    ('id="searchBtn"', 'id="searchBtn" data-tour="recherche"'),
    ('</body>', '<script src="/assets/tour.js"></script>\n</body>'),
    # outil privé non publié : on retire son lien du menu
    ("'<a href=\"dashboard.html\">' + ic('list') + 'Tasks &amp; Memory ' + ic('ext', 13) + '</a>'", "''"),
] + [(f'id="v-{v}"', f'id="v-{v}" data-tour="{v}"') for v in ('today', 'revise', 'exam', 'progress', 'grades', 'news', 'thesis')]

for avant, apres in REMPLACEMENTS:
    if html.count(avant) != 1:
        sys.exit(f'ÉCHEC — « {avant} » trouvé {html.count(avant)} fois au lieu d’une : le dépôt major a changé.')
    html = html.replace(avant, apres)
html = html.replace('EM Normandie', 'the school')  # la démo ne nomme pas l'école

os.makedirs(CIBLE, exist_ok=True)
open(os.path.join(CIBLE, 'index.html'), 'w', encoding='utf-8').write(html)
shutil.copy(os.path.join(SOURCE, 'study-data.js'), CIBLE)
print(f'OK — demos/major/ fabriqué depuis {SOURCE}')
