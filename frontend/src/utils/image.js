/** Redimensionne et compresse une image (JPEG) : photo « compressée automatiquement ». Retourne une data URL. */
export function compressImage(file, { maxSize = 640, quality = 0.85 } = {}) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
      const w = Math.round(img.width * scale);
      const h = Math.round(img.height * scale);
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#fff"; // PNG transparent → fond blanc
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Image illisible"));
    };
    img.src = url;
  });
}

const FALLBACK_IMAGE = 'https://placehold.co/400x400?text=ALIMMA';

/**
 * Corrige les URLs d'images renvoyées par l'API.
 * Gère :
 *  - "https://https://..."  (double protocole)
 *  - "https//..."           (protocole sans ":")
 *  - "http://https://..."
 *  - URLs relatives ("/uploads/...")
 */
export const fixImageUrl = (raw) => {
  if (!raw) return FALLBACK_IMAGE;

  // Si c'est un objet {url, path, src}, on extrait la chaîne
  const str = typeof raw === 'string' ? raw : (raw.url || raw.path || raw.src || '');
  if (!str) return FALLBACK_IMAGE;

  let url = str.trim();

  // 1) "https//" ou "http//" (sans les ":") → "https://" / "http://"
  url = url.replace(/^(https?)\/\//i, '$1://');

  // 2) Double protocole "https://https://..." → on ne garde que le dernier
  //    Boucle pour gérer les cas en cascade (https://http://https://...)
  while (/^https?:\/\/https?:\/\//i.test(url)) {
    url = url.replace(/^https?:\/\//i, '');
  }

  // 3) Si l'URL commence par "//" (protocole relatif), on préfixe https:
  if (url.startsWith('//')) {
    url = `https:${url}`;
  }

  // 4) URL absolue valide → on la renvoie
  if (/^https?:\/\/[^/]+\.[^/]+/i.test(url)) {
    return url;
  }

  // 5) Sinon, on considère que c'est un chemin relatif → fallback
  //    (adapte si tu as un backend qui sert des fichiers statiques)
  return FALLBACK_IMAGE;
};

export const FALLBACK = FALLBACK_IMAGE;
/**
 * Vignette 400 px d'une annonce (B8) pour les listes, cartes et la carte.
 * `vignettes` suit l'ordre de `images` ; pour une ancienne annonce, l'API renvoie l'image normale.
 * La galerie de la fiche détail utilise `images` (1600 px max).
 */
export const vignette = (annonce, index = 0) =>
  fixImageUrl(annonce?.vignettes?.[index] ?? annonce?.images?.[index] ?? annonce?.image);
