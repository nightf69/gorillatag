"""Monte les sons du jeu à partir des fichiers d'origine (sons/SOURCES.md) : coupe, niveau, boucle sans couture.
Usage : python3 -I outils/sons/fabriquer_sons.py dossier_des_originaux dossier_de_sortie
Chaque boucle est précédée de 0,125 s de sa propre fin et suivie de 0,3 s de son début : le lecteur peut sauter sans clic."""
import subprocess, sys
import numpy as np
SR = 44100
def lire(f, voies=2):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', str(voies), '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(r, 'f4').reshape(-1, voies).copy()
def ecrire(x, sortie, debit):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(x.shape[1]), '-i', '-', '-map_metadata', '-1', '-b:a', debit, sortie], input=np.clip(x, -.98, .98).astype('f4').tobytes(), check=True)
def recaler(x, d0, L, large=.08):
    """Cherche autour de L secondes la longueur où la reprise ressemble le plus au début."""
    n, a = int(1.5 * SR), int(d0 * SR); m = x.mean(1); ref = m[a:a + n]; best = (-9, L)
    for k in range(int((L - large) * SR), int((L + large) * SR), 16):
        s = m[a + k:a + k + n]
        if len(s) < n: break
        c = float((ref * s).sum() / (np.sqrt((ref ** 2).sum() * (s ** 2).sum()) + 1e-9))
        if c > best[0]: best = (c, k / SR)
    return best
def boucle(x, d0, L, fondu, sortie, debit, niveau):
    a, n, f = int(d0 * SR), int(round(L * SR)), int(fondu * SR); y = x[a:a + n].copy()
    if f:  # la fin se fond dans ce qui précède le début
        k = np.linspace(0, 1, f)[:, None]; y[-f:] = y[-f:] * np.cos(k * np.pi / 2) + x[a - f:a] * np.sin(k * np.pi / 2)
    y *= niveau / np.sqrt((y ** 2).mean()); p = int(.125 * SR); ecrire(np.concatenate([y[-p:], y, y[:int(.3 * SR)]]), sortie, debit); print(sortie, 'boucle %.5f s' % (n / SR))
def coup(x, d0, d, sortie, pic):
    y = x[int(d0 * SR):int((d0 + d) * SR)].copy(); f = int(.06 * SR); f = min(f, len(y) // 2); y[-f:] *= np.linspace(1, 0, f)[:, None]; y *= pic / np.abs(y).max(); ecrire(y, sortie, '80k')
if __name__ == '__main__':
    o, s = sys.argv[1:3]
    x = lire(o + '/bamboo.ogg'); boucle(x, 0, len(x) / SR, 0, s + '/chasse.mp3', '112k', .13)
    x = lire(o + '/tribal.mp3'); c, L = recaler(x, 24, 96, 8); print('accueil : ressemblance %.2f à %.3f s' % (c, L)); boucle(x, 24, L, 2.0, s + '/accueil.mp3', '96k', .10)
    x = lire(o + '/oiseaux.ogg'); boucle(x, 2.2, len(x) / SR - 2.6, 2.0, s + '/foret.mp3', '80k', .05)
    for n, f, a, d in [('terre1', 'pas/mud02', 0, .25), ('terre2', 'pas/leaves01', 0, .20), ('feuille1', 'pas/leaves02', 0, .4), ('bois1', 'pas/wood01', 0, .24), ('bois2', 'pas/wood02', 0, .24), ('bois3', 'pas/wood03', 0, .31), ('pierre1', 'pas/stone01', .02, .27), ('pierre2', 'pas/gravel', .02, .24), ('cri', 'gorille/ogg/gorilla_roar', 0, 1.5)]: coup(lire(o + '/' + f + '.ogg', 1), a, d, f'{s}/{n}.mp3', .8)
    x = lire(o + '/feuilles.mp3', 1)
    for i, a in enumerate([2.84, 13.39, 18.62, 25.43]): coup(x, a, .5, f'{s}/feuille{i + 2}.mp3', .8)
