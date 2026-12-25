"""Optimisation des images (B8) : taille, vignette, orientation, métadonnées retirées."""
from io import BytesIO

import pytest
from django.core.files.storage import default_storage
from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image
from rest_framework.exceptions import ValidationError

from apps.catalogue.models import Annonce
from apps.catalogue.tests.test_publication_annonces import (  # noqa: F401 (fixtures)
    URL,
    auth_headers,
    categorie,
    donnees_annonce,
    vendeur,
)
from config import media

TAG_ORIENTATION = 0x0112
TAG_GPS = 0x8825
TAG_MODELE = 0x0110


def photo_de_telephone(largeur=4000, hauteur=3000, orientation=6):
    """JPEG comme en produit un téléphone : coordonnées GPS, modèle, orientation."""
    exif = Image.Exif()
    exif[TAG_MODELE] = "Téléphone de test"
    exif[TAG_ORIENTATION] = orientation  # 6 = à tourner de 90° pour l'afficher
    # Douala : 4° 3' N, 9° 42' E.
    exif.get_ifd(TAG_GPS).update({1: "N", 2: (4.0, 3.0, 0.0), 3: "E", 4: (9.0, 42.0, 0.0)})
    contenu = BytesIO()
    Image.new("RGB", (largeur, hauteur), "blue").save(
        contenu, format="JPEG", exif=exif.tobytes(), quality=70
    )
    return SimpleUploadedFile("photo.jpg", contenu.getvalue(), content_type="image/jpeg")


def relire(contenu):
    image = Image.open(BytesIO(contenu.read() if hasattr(contenu, "read") else contenu))
    image.load()
    return image


def sans_metadonnees(image):
    """Aucune trace EXIF, XMP ni ICC dans le fichier produit."""
    exif = image.getexif()
    return (
        len(exif) == 0
        and not exif.get_ifd(TAG_GPS)
        and "exif" not in image.info
        and "xmp" not in image.info
        and "icc_profile" not in image.info
    )


def test_photo_reduite_tournee_et_sans_gps():
    image = relire(media.convertir_en_webp(photo_de_telephone()))

    assert image.format == "WEBP"
    # 4000 × 3000 couchée (orientation 6) → remise debout puis réduite.
    assert image.size == (1200, 1600)
    assert sans_metadonnees(image)


def test_petite_image_jamais_agrandie():
    image = relire(media.convertir_en_webp(photo_de_telephone(300, 200, orientation=1)))

    assert image.size == (300, 200)
    assert sans_metadonnees(image)


def test_vignette_et_image_enregistrees(settings, tmp_path):
    settings.MEDIA_ROOT = tmp_path

    url, url_vignette = media.enregistrer_image_et_vignette(photo_de_telephone(), "essai")

    assert url != url_vignette
    with default_storage.open(media.nom_media_depuis_url(url, settings.MEDIA_URL)) as f:
        assert max(relire(f).size) == 1600
    with default_storage.open(media.nom_media_depuis_url(url_vignette, settings.MEDIA_URL)) as f:
        vignette = relire(f)
    assert max(vignette.size) == 400
    assert sans_metadonnees(vignette)


def test_bombe_de_decompression_refusee(monkeypatch):
    monkeypatch.setattr(media, "PIXELS_MAX", 1000)

    with pytest.raises(ValidationError):
        media.convertir_en_webp(photo_de_telephone(100, 100))


@pytest.mark.django_db
def test_annonce_publiee_expose_ses_vignettes(
    client, vendeur, categorie, settings, tmp_path  # noqa: F811
):
    settings.MEDIA_ROOT = tmp_path
    reponse = client.post(
        URL,
        donnees_annonce(categorie, images=[photo_de_telephone()]),
        **auth_headers(vendeur),
    )

    assert reponse.status_code == 201, reponse.json()
    corps = reponse.json()
    assert len(corps["vignettes"]) == len(corps["images"]) == 1
    image = Annonce.objects.get().images.get()
    assert image.url_vignette and image.url_vignette != image.url
    assert corps["vignettes"][0] == image.url_vignette


@pytest.mark.django_db
def test_image_ancienne_sans_vignette_renvoie_l_image(client, vendeur, categorie):  # noqa: F811
    from apps.catalogue.serializers import AnnonceSerializer

    annonce = Annonce.objects.create(
        vendeur=vendeur, categorie=categorie, titre="Ancienne", description="Avant B8",
        prix="1000.00", ville="Douala", statut=Annonce.Statut.ACTIVE,
    )
    annonce.images.create(url="https://exemple.test/a.webp", ordre=0)

    assert AnnonceSerializer(annonce).data["vignettes"] == ["https://exemple.test/a.webp"]
