"""Services sans état du panier conservé dans Redis."""
from decimal import Decimal, InvalidOperation

from django.conf import settings
from django.core.cache import cache

from apps.catalogue.models import Annonce
from config.money import fcfa

from .models import ParametreSite

PANIER_TTL_SECONDES = 7 * 24 * 60 * 60
FRAIS_LIVRAISON_CLE = "frais_livraison_defaut"
# Paramètres modifiables par l'administration (table parametres_site). Sans
# valeur en base, les valeurs par défaut des settings s'appliquent.
COMMISSION_POURCENTAGE_CLE = "commission_pourcentage"
FRAIS_SERVICE_CLE = "frais_service_fcfa"


def cle_panier(utilisateur_id):
    """Retourne la clé Redis stable et isolée d'un panier utilisateur."""
    return f"panier:{utilisateur_id}"


def lire_contenu(utilisateur_id):
    """Lit et normalise le contenu Redis sans jamais y stocker de prix."""
    contenu = cache.get(cle_panier(utilisateur_id), {})
    if not isinstance(contenu, dict):
        return {}
    resultat = {}
    for annonce_id, quantite in contenu.items():
        try:
            annonce_id = int(annonce_id)
            quantite = int(quantite)
        except (TypeError, ValueError):
            continue
        if annonce_id > 0 and quantite > 0:
            resultat[str(annonce_id)] = quantite
    return resultat


def enregistrer_contenu(utilisateur_id, contenu):
    """Enregistre le panier pour sept jours à compter de sa dernière activité."""
    cle = cle_panier(utilisateur_id)
    if contenu:
        cache.set(cle, contenu, timeout=PANIER_TTL_SECONDES)
    else:
        cache.delete(cle)


def _parametre_decimal(cle, defaut):
    """Lit un paramètre numérique positif ; une valeur illisible donne ``defaut``."""
    valeur = ParametreSite.objects.filter(cle=cle).values_list("valeur", flat=True).first()
    try:
        nombre = Decimal(valeur) if valeur is not None else Decimal(str(defaut))
    except (InvalidOperation, TypeError):
        nombre = Decimal(str(defaut))
    return max(nombre, Decimal("0"))


def frais_livraison():
    """Lit les frais configurés, ou zéro si le paramètre n'est pas encore défini."""
    return fcfa(_parametre_decimal(FRAIS_LIVRAISON_CLE, 0))


def commission_alimma(montant_produit_net, montant_total):
    """Calcule la part ALIMMA d'une vente, arrondie au FCFA inférieur.

    Commission = pourcentage du prix de l'article après réduction (les frais
    de livraison reviennent entièrement au vendeur, qui livre lui-même)
    + frais de service fixes. Elle ne dépasse jamais le total payé.
    """
    pourcentage = min(
        _parametre_decimal(COMMISSION_POURCENTAGE_CLE, settings.COMMISSION_POURCENTAGE),
        Decimal("100"),
    )
    frais_service = _parametre_decimal(FRAIS_SERVICE_CLE, settings.FRAIS_SERVICE_FCFA)
    commission = fcfa(Decimal(montant_produit_net) * pourcentage / 100) + fcfa(frais_service)
    return min(commission, montant_total)


def construire_panier(utilisateur_id):
    """Recalcule les lignes et retire les annonces devenues indisponibles."""
    contenu = lire_contenu(utilisateur_id)
    ids = [int(annonce_id) for annonce_id in contenu]
    annonces = (
        Annonce.objects.filter(id__in=ids, statut=Annonce.Statut.ACTIVE)
        .select_related("vendeur", "categorie")
        .prefetch_related("images")
    )
    par_id = {annonce.id: annonce for annonce in annonces}
    articles = []
    indisponibles = False
    contenu_valide = {}
    for annonce_id, quantite in contenu.items():
        annonce = par_id.get(int(annonce_id))
        if annonce is None:
            indisponibles = True
            continue
        contenu_valide[annonce_id] = quantite
        total_ligne = fcfa(annonce.prix * quantite)
        articles.append(
            {
                "annonce": annonce,
                "quantite": quantite,
                "prix_unitaire": fcfa(annonce.prix),
                "total_ligne": total_ligne,
            }
        )
    enregistrer_contenu(utilisateur_id, contenu_valide)
    sous_total = sum((article["total_ligne"] for article in articles), 0)
    frais = frais_livraison() if articles else 0
    resultat = {
        "articles": articles,
        "sous_total": sous_total,
        "frais_livraison": frais,
        "total": sous_total + frais,
    }
    if indisponibles:
        resultat["message"] = "Les annonces devenues indisponibles ont été retirées du panier."
    return resultat
