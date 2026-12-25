"""Répare les URL R2 historiques auxquelles le nom du bucket manque."""
from urllib.parse import urlsplit, urlunsplit

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from apps.accounts.models import Utilisateur
from apps.catalogue.models import AnnonceImage


def url_r2_reparee(url, nom_bucket):
    """Ajoute le bucket au chemin d'une URL publique R2 incomplète.

    Les objets ne sont ni copiés ni modifiés : seule l'URL persistée en
    base est corrigée. Une URL qui contient déjà le bucket est inchangée.
    """
    if not url:
        return url

    url_decoupee = urlsplit(url)
    if not url_decoupee.netloc.endswith(".r2.dev"):
        return url

    prefixe_bucket = f"/{nom_bucket}/"
    if url_decoupee.path.startswith(prefixe_bucket):
        return url

    nouveau_chemin = f"/{nom_bucket}/{url_decoupee.path.lstrip('/')}"
    return urlunsplit(
        (
            url_decoupee.scheme,
            url_decoupee.netloc,
            nouveau_chemin,
            url_decoupee.query,
            url_decoupee.fragment,
        )
    )


class Command(BaseCommand):
    """Met à jour, de manière idempotente, les URL R2 déjà en base."""

    help = "Ajoute le nom du bucket aux URL publiques R2 incomplètes."

    def add_arguments(self, parser):
        parser.add_argument(
            "--bucket-name",
            default=getattr(settings, "AWS_STORAGE_BUCKET_NAME", ""),
            help="Nom du bucket R2 à insérer dans les URL.",
        )
        parser.add_argument(
            "--dry-run",
            action="store_true",
            help="Affiche le nombre d'URL concernées sans modifier la base.",
        )

    def handle(self, *args, **options):
        """Corrige les images d'annonce et les photos de profil concernées."""
        nom_bucket = options["bucket_name"].strip()
        dry_run = options["dry_run"]
        if not nom_bucket:
            raise CommandError("Indiquez --bucket-name ou configurez AWS_STORAGE_BUCKET_NAME.")

        images_corrigees = 0
        profils_corriges = 0
        with transaction.atomic():
            for image in AnnonceImage.objects.iterator():
                nouvelle_url = url_r2_reparee(image.url, nom_bucket)
                if nouvelle_url == image.url:
                    continue
                images_corrigees += 1
                if not dry_run:
                    image.url = nouvelle_url
                    image.save(update_fields=["url"])

            for utilisateur in Utilisateur.objects.exclude(photo_url__isnull=True).iterator():
                nouvelle_url = url_r2_reparee(utilisateur.photo_url, nom_bucket)
                if nouvelle_url == utilisateur.photo_url:
                    continue
                profils_corriges += 1
                if not dry_run:
                    utilisateur.photo_url = nouvelle_url
                    utilisateur.save(update_fields=["photo_url", "updated_at"])

        mode = "Simulation" if dry_run else "Réparation"
        self.stdout.write(
            self.style.SUCCESS(
                f"{mode} terminée : {images_corrigees} image(s) d'annonce, "
                f"{profils_corriges} photo(s) de profil."
            )
        )
