// Vérifie que chaque import relatif correspond EXACTEMENT (casse comprise) à un
// fichier existant. Windows et macOS ignorent la casse, Linux non : sans ce
// contrôle, un import « ./Navbar » vers « NavBar.jsx » passe en local mais casse
// le build de la CI et de Vercel. Utilisé par le test src/test/importCase.test.js.
import fs from 'node:fs';
import path from 'node:path';

const EXTENSIONS = ['', '.js', '.jsx', '.css', '/index.js', '/index.jsx'];

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
}

// Vrai si le chemin existe avec exactement cette casse, segment par segment.
function existsExact(root, absolute) {
  const parts = path.relative(root, absolute).split(path.sep);
  let current = root;
  for (const part of parts) {
    if (part === '..') { current = path.dirname(current); continue; }
    if (!fs.existsSync(current) || !fs.readdirSync(current).includes(part)) return false;
    current = path.join(current, part);
  }
  return fs.statSync(current).isFile();
}

/** Retourne la liste des imports relatifs introuvables (fichier → import). */
export function findBrokenImports(root) {
  const broken = [];
  const files = walk(path.join(root, 'src')).filter((f) => /\.(jsx?)$/.test(f));
  for (const file of files) {
    // Les lignes commentées ne comptent pas.
    const source = fs.readFileSync(file, 'utf8').replace(/^\s*\/\/.*$/gm, '');
    const pattern = /(?:from\s+|import\s*\(\s*|import\s+)['"](\.[^'"]+)['"]/g;
    for (const match of source.matchAll(pattern)) {
      const base = path.resolve(path.dirname(file), match[1]);
      if (!EXTENSIONS.some((ext) => existsExact(root, base + ext))) {
        broken.push(`${path.relative(root, file)} → ${match[1]}`);
      }
    }
  }
  return broken;
}

// Lancement direct : node scripts/check-import-case.mjs
if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  const broken = findBrokenImports(process.cwd());
  broken.forEach((b) => console.error(b));
  process.exit(broken.length ? 1 : 0);
}
