"""Prépare une copie du jeu sans caméra ni téléphone, pour les pages qui interdisent la webcam (artefact claude.ai).
python3 outils/version_clavier.py dossier"""
import os, re, shutil, sys
ici, vers = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'), sys.argv[1]
sauf = re.compile(r'vendor/mediapipe|LICENSE-peerjs|qrcode|peerjs|SOURCES|__pycache__')
for d in ('js', 'polices', 'sons', 'vendor'):
    for r, _, l in os.walk(os.path.join(ici, d)):
        for f in l:
            a = os.path.relpath(os.path.join(r, f), ici)
            if not sauf.search(a) and not f.startswith('.'): os.makedirs(os.path.dirname(os.path.join(vers, a)), exist_ok=True); shutil.copyfile(os.path.join(ici, a), os.path.join(vers, a))
licence = os.path.join(vers, 'vendor/three/LICENSE')
if os.path.exists(licence): os.replace(licence, licence + '.txt')
shutil.copyfile(os.path.join(ici, 'style.css'), os.path.join(vers, 'style.css')); s = open(os.path.join(ici, 'index.html'), encoding='utf-8').read()

def changer(motif, par, options=0):
    """Un remplacement qui ne trouve rien est une erreur : l'accueil a changé, ce script doit suivre."""
    global s; s, n = re.subn(motif, lambda _: par, s, flags=options)
    if not n: sys.exit('introuvable dans index.html : ' + motif)

changer(r'<title>.*?</title>', '<title>Gorille perché, version clavier</title>\n<meta name="claude:search" content="Jeu de chat en 3D à la première personne, au clavier et à la souris. On joue un gorille qui court en frappant le sol, grimpe aux arbres et se balance de branche en branche dans une forêt low poly. Trois modes : contagion, chat perché, ramassage de bananes. Façon Gorilla Tag, tag game, jeu de poursuite et d’escalade.">')
changer(r'<link rel="modulepreload" href="js/main.js">', ''); changer(r'<body data-ecran', '<body data-clavier data-ecran')
s = re.sub(r'\n<script src="vendor/(peerjs|qrcode).*?</script>', '', s)
changer(r'\n\s*<button class="grand" id="b-tel">.*?</button>\n\s*<button class="grand second" id="b-pc">.*?</button>\n\s*<button class="grand second" id="b-multi">.*?</button>\n\s*<div class="rang"><button class="lien" id="b-clavier">.*?</button>', '\n      <button class="grand" id="b-clavier">Jouer au clavier</button>\n      <div class="rang">', re.S)
changer(r'<p class="note" id="n-camera">.*?</p>', '<p class="note" id="n-camera">Cette page interdit la webcam. La version qui lit tes bras est dans le dépôt gorillatag.</p>')
changer(r'(?<=<h2>Comment on joue</h2>).*?(?=<div class="cote">)', '\n    <p>Tes mains font tout. Elles frappent le sol pour courir, s’accrochent aux troncs, aux murs et aux branches, puis tirent pour monter. Garde le clic enfoncé pour t’accrocher, relâche-le pour lâcher. Accroché à un mur, un appui sur Espace t’éjecte de l’autre côté : dans une ruelle, tu montes en rebondissant. Elles tiennent sept secondes, puis elles glissent : pose-toi pour les reposer.</p>\n    ', re.S)
open(os.path.join(vers, 'index.html'), 'w', encoding='utf-8').write(s)
