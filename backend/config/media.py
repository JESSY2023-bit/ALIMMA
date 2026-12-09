"""Préparation et enregistrement des images envoyées par les utilisateurs (B8).

Chaque image reçue (annonce, photo de profil, pièce de litige) est :
1. contrôlée : 40 mégapixels au maximum, contre les « bombes de décompression »
   (un petit fichier qui occupe des Go de mémoire une fois décodé) ;
2. remise à l'endroit selon son orientation EXIF (photos de téléphone) ;
3. réduite : 1600 px au plus sur le côté le plus long (jamais agrandie) ;
4. réencodée en WebP qualité 80, **sans aucune métadonnée** : ni EXIF (donc
   ni coordonnées GPS, ni modèle de téléphone), ni XMP, ni profil ICC.

Pour les annonces, une vignette de 400 px est produite en plus, pour les
listes et la carte.

Le traitement est fait pendant la requête, pas dans le worker : ainsi
l'original (avec ses coordonnées GPS) n'est jamais écrit dans le stockage,
même quelques secondes. Une image de 5 Mo se traite en moins d'une seconde.
"""
from io import BytesIO
from uuid import uuid4

from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from PIL import Image, ImageOps
from rest_framework.exceptions import ValidationError

COTE_MAX = 1600
COTE_VIGNETTE = 400
COTE_PROFIL = 800
QUALITE_WEBP = 80
PIXELS_MAX = 40_000_000

# Au-delà, Pillow refuse d'ouvrir le fichier (DecompressionBombError).
Image.MAX_IMAGE_PIXELS = PIXELS_MAX


def _ouvrir(fichier):
    """Ouvre l'image, vérifie sa taille en pixels et la remet à l'endroit."""
    fichier.seek(0)
    try:
        image = Image.open(fichier)
        largeur, hauteur = image.size
        if largeur * hauteur > PIXELS_MAX:
            raise ValidationError("L'image est trop grande (40 mégapixels maximum).")
        image.load()
    except (Image.DecompressionBombError, Image.DecompressionBombWarning) as exc:
        raise ValidationError("L'image est trop grande (40 mégapixels maximum).") from exc
    finally:
        fichier.seek(0)
    # L'orientation EXIF est appliquée aux pixels AVANT de jeter les
    # métadonnées, sinon les photos de téléphone resteraient couchées.
    image = ImageOps.exif_transpose(image)
    if image.mode not in {"RGB", "RGBA"}:
        image = image.convert("RGBA" if "transparency" in image.info else "RGB")
    return image


def _encoder(image, cote):
    """Réduit l'image à ``cote`` px maximum et l'encode en WebP sans métadonnées."""
    copie = image.copy()
    copie.thumbnail((cote, cote), Image.Resampling.LANCZOS)
    # Rien de ce que contenait le fichier d'origine n'est recopié.
    copie.info = {}
    contenu = BytesIO()
    copie.save(
        contenu, format="WEBP", quality=QUALITE_WEBP, method=6,
        exif=b"", xmp=b"", icc_profile=None,
    )
    return ContentFile(contenu.getvalue())


def convertir_en_webp(fichier, cote=COTE_MAX):
    """Image prête à stocker : à l'endroit, réduite, WebP, sans métadonnées."""
    return _encoder(_ouvrir(fichier), cote)


def _sauver(contenu, dossier, suffixe=""):
    nom = f"{dossier}/{uuid4().hex}{suffixe}.webp"
    return default_storage.url(default_storage.save(nom, contenu))


def enregistrer_image(fichier, dossier, cote=COTE_MAX):
    """Enregistre une image traitée sous un nom aléatoire et retourne son URL."""
    return _sauver(convertir_en_webp(fichier, cote), dossier)


def enregistrer_image_et_vignette(fichier, dossier):
    """Enregistre l'image (1600 px) et sa vignette (400 px) ; retourne les deux URL."""
    image = _ouvrir(fichier)
    url = _sauver(_encoder(image, COTE_MAX), dossier)
    url_vignette = _sauver(_encoder(image, COTE_VIGNETTE), dossier, "-v")
    return url, url_vignette


def nom_media_depuis_url(url, media_url):
    """Extrait un chemin relatif local depuis une URL média historique."""
    if not url or not url.startswith(media_url):
        return None
    return url.removeprefix(media_url).lstrip("/")
