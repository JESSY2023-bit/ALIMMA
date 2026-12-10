"""Commande peupler_demo (D4) : données cohérentes, idempotente, jamais en production."""
from io import StringIO

import pytest
from django.core.management import call_command
from django.core.management.base import CommandError

from apps.accounts.models import Utilisateur
from apps.avis.models import Avis
from apps.catalogue.models import Annonce
from apps.commandes.models import Commande
from apps.litiges.models import Litige
from apps.paiements import sequestre


@pytest.fixture(autouse=True)
def medias_temporaires(settings, tmp_path):
    settings.MEDIA_ROOT = tmp_path


@pytest.mark.django_db
def test_peuple_une_demo_coherente_et_idempotente():
    sortie = StringIO()

    call_command("peupler_demo", mot_de_passe="demo-solide-123", stdout=sortie)

    assert "demo-solide-123" in sortie.getvalue()
    assert Utilisateur.objects.filter(telephone__startswith="+237699").count() == 8
    assert Utilisateur.objects.get(telephone="+237699000001").check_password("demo-solide-123")
    assert Annonce.objects.filter(statut=Annonce.Statut.EN_ATTENTE_MODERATION).count() == 2
    statuts = sorted(Commande.objects.values_list("statut", flat=True))
    assert statuts == sorted([
        "attente_vendeur", "acceptee", "livree", "terminee", "terminee", "terminee",
        "annulee", "litige",
    ])
    assert Avis.objects.count() == 3
    assert Litige.objects.count() == 1
    # L'argent est cohérent pour chaque commande (aucun montant perdu).
    for commande in Commande.objects.all():
        assert sequestre.soldes(commande.id)["bloque_restant"] >= 0

    call_command("peupler_demo", stdout=StringIO())
    assert Commande.objects.count() == 8


@pytest.mark.django_db
def test_refusee_sans_passerelle_simulee(settings):
    settings.PAIEMENT_SIMULATION_ACTIVE = False

    with pytest.raises(CommandError):
        call_command("peupler_demo", stdout=StringIO())
    assert not Utilisateur.objects.exists()
