"""Pilotage de la plateforme par l'administrateur (D2, version réduite de C6).

- GET  /v1/admin/statistiques?du=&au=        : indicateurs agrégés (cache 60 s) ;
- GET  /v1/admin/parametres                   : paramètres modifiables du site ;
- PATCH /v1/admin/parametres                  : modification tracée au journal ;
- GET  /v1/admin/journal                      : journal de modération paginé ;
- GET  /v1/admin/moderateurs/{id}/journal     : actions d'un modérateur.

Les indicateurs sont calculés en SQL agrégé (COUNT / SUM), jamais en
parcourant les lignes en Python.
"""
from datetime import datetime, time, timedelta

from django.core.cache import cache
from django.db import transaction
from django.db.models import Count, Q, Sum
from django.db.models.functions import TruncDate
from django.utils import timezone
from drf_spectacular.utils import OpenApiParameter, OpenApiTypes, extend_schema
from rest_framework import serializers
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.generics import ListAPIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import Utilisateur
from apps.accounts.permissions import EstAdministrateur
from apps.accounts.serializers import ErreurSerializer
from apps.catalogue.models import Annonce
from apps.commandes.models import Commande, ParametreSite
from apps.litiges.models import Litige
from apps.moderation.models import Signalement
from apps.paiements.models import MouvementSequestre

from .models import JournalModeration

DUREE_CACHE_STATISTIQUES = 60

# Seuls ces paramètres sont modifiables par l'API. Une clé inconnue est
# refusée : pas de « paramètre fantôme » écrit par erreur.
PARAMETRES_MODIFIABLES = {
    "frais_livraison_defaut": ("entier", "Frais de livraison par défaut (FCFA)."),
    "commission_pourcentage": ("decimal", "Commission ALIMMA en % du prix (provisoire)."),
    "frais_service_fcfa": ("entier", "Frais de service fixes par commande (FCFA)."),
    "cgu_url": ("texte", "Lien vers les conditions générales d'utilisation."),
    "mentions_legales_url": ("texte", "Lien vers les mentions légales."),
}


def _date(request, nom):
    valeur = request.query_params.get(nom)
    if not valeur:
        return None
    try:
        return datetime.strptime(valeur, "%Y-%m-%d").date()
    except ValueError as exc:
        raise ValidationError({nom: ["Format attendu : AAAA-MM-JJ."]}) from exc


def _periode(request):
    """(début, fin) en datetimes Africa/Douala, bornes incluses ; None = sans borne."""
    du, au = _date(request, "du"), _date(request, "au")
    if du and au and du > au:
        raise ValidationError({"du": ["La date de début doit précéder la date de fin."]})
    debut = timezone.make_aware(datetime.combine(du, time.min)) if du else None
    fin = timezone.make_aware(datetime.combine(au, time.max)) if au else None
    return debut, fin


def _filtre(champ, debut, fin):
    filtre = Q()
    if debut:
        filtre &= Q(**{f"{champ}__gte": debut})
    if fin:
        filtre &= Q(**{f"{champ}__lte": fin})
    return filtre


def calculer_statistiques(debut, fin):
    """Indicateurs de la période (commandes, argent, litiges) et état actuel."""
    commandes = Commande.objects.filter(_filtre("created_at", debut, fin))
    par_statut = dict(
        commandes.values_list("statut").annotate(n=Count("id")).values_list("statut", "n")
    )
    nb_commandes = sum(par_statut.values())

    argent = MouvementSequestre.objects.filter(
        _filtre("created_at", debut, fin), statut=MouvementSequestre.Statut.EFFECTUE
    ).aggregate(
        encaisse=Sum("montant", filter=Q(type=MouvementSequestre.Type.BLOCAGE)),
        commissions=Sum("montant", filter=Q(type=MouvementSequestre.Type.COMMISSION)),
        reverse=Sum("montant", filter=Q(type=MouvementSequestre.Type.REVERSEMENT)),
        rembourse=Sum("montant", filter=Q(type=MouvementSequestre.Type.REMBOURSEMENT)),
    )
    # Envoyés ou à envoyer, pas encore confirmés par l'opérateur (le worker
    # et la tâche de suivi les font passer « effectue »).
    en_attente = MouvementSequestre.objects.filter(
        _filtre("created_at", debut, fin), statut=MouvementSequestre.Statut.EN_ATTENTE
    ).aggregate(
        reverse=Sum("montant", filter=Q(type=MouvementSequestre.Type.REVERSEMENT)),
        rembourse=Sum("montant", filter=Q(type=MouvementSequestre.Type.REMBOURSEMENT)),
    )
    litiges = Litige.objects.filter(_filtre("created_at", debut, fin)).count()
    # Taux de litiges : parmi les commandes allées jusqu'à la remise.
    remises = commandes.filter(
        statut__in=(
            Commande.Statut.LIVREE, Commande.Statut.LITIGE,
            Commande.Statut.TERMINEE, Commande.Statut.REMBOURSEE,
        )
    ).count()
    encaisse = argent["encaisse"] or 0
    return {
        "periode": {
            "du": debut.date().isoformat() if debut else None,
            "au": fin.date().isoformat() if fin else None,
        },
        # État actuel de la plateforme (indépendant de la période).
        "nb_utilisateurs": Utilisateur.objects.filter(est_actif=True).count(),
        "nb_vendeurs": Annonce.objects.values("vendeur_id").distinct().count(),
        "nb_annonces_actives": Annonce.objects.filter(statut=Annonce.Statut.ACTIVE).count(),
        "nb_annonces_en_attente": Annonce.objects.filter(
            statut=Annonce.Statut.EN_ATTENTE_MODERATION
        ).count(),
        "litiges_ouverts": Litige.objects.filter(statut__in=Litige.STATUTS_OUVERTS).count(),
        "signalements_ouverts": Signalement.objects.filter(
            statut__in=Signalement.STATUTS_OUVERTS
        ).count(),
        # Activité de la période.
        "nb_commandes": nb_commandes,
        "commandes_par_statut": par_statut,
        "volume_paye_fcfa": encaisse,
        "chiffre_affaires_total": encaisse,  # nom historique du contrat
        "commissions_fcfa": argent["commissions"] or 0,
        "reverse_vendeurs_fcfa": argent["reverse"] or 0,
        "rembourse_fcfa": argent["rembourse"] or 0,
        "reverse_en_attente_fcfa": en_attente["reverse"] or 0,
        "rembourse_en_attente_fcfa": en_attente["rembourse"] or 0,
        "nb_litiges": litiges,
        "taux_litiges": round(litiges / remises, 4) if remises else 0,
        "serie_commandes": serie_commandes(debut, fin),
    }


JOURS_SERIE_MAX = 92


def serie_commandes(debut, fin):
    """Commandes créées par jour (Africa/Douala), jours vides compris, pour la courbe.

    Sans période : les 30 derniers jours. La série est bornée à 92 jours
    (les plus récents de la période) pour garder une réponse légère.
    """
    dernier = (fin or timezone.now()).astimezone(timezone.get_current_timezone()).date()
    premier = (
        debut.astimezone(timezone.get_current_timezone()).date()
        if debut else dernier - timedelta(days=29)
    )
    premier = max(premier, dernier - timedelta(days=JOURS_SERIE_MAX - 1))
    borne_debut = timezone.make_aware(datetime.combine(premier, time.min))
    borne_fin = timezone.make_aware(datetime.combine(dernier, time.max))
    par_jour = dict(
        Commande.objects.filter(created_at__gte=borne_debut, created_at__lte=borne_fin)
        .annotate(jour=TruncDate("created_at", tzinfo=timezone.get_current_timezone()))
        .values("jour")
        .annotate(n=Count("id"))
        .values_list("jour", "n")
    )
    nb_jours = (dernier - premier).days + 1
    return [
        {"jour": (premier + timedelta(days=i)).isoformat(),
         "commandes": par_jour.get(premier + timedelta(days=i), 0)}
        for i in range(nb_jours)
    ]


class StatistiquesView(APIView):
    """Tableau de bord de l'administrateur."""

    permission_classes = [IsAuthenticated, EstAdministrateur]

    @extend_schema(
        tags=["Administration"],
        parameters=[
            OpenApiParameter("du", OpenApiTypes.DATE, description="Début (inclus)."),
            OpenApiParameter("au", OpenApiTypes.DATE, description="Fin (incluse)."),
        ],
        responses={200: OpenApiTypes.OBJECT, 401: ErreurSerializer, 403: ErreurSerializer,
                   422: ErreurSerializer},
        operation_id="admin_statistiques_retrieve",
        summary="Statistiques globales de la plateforme",
    )
    def get(self, request):
        """Indicateurs agrégés, mis en cache une minute par période."""
        debut, fin = _periode(request)
        # Clé sans espaces ni « : » parasites : seulement les jours demandés.
        cle = "admin:statistiques:{}:{}".format(
            debut.date().isoformat() if debut else "-", fin.date().isoformat() if fin else "-"
        )
        donnees = cache.get(cle)
        if donnees is None:
            donnees = calculer_statistiques(debut, fin)
            cache.set(cle, donnees, timeout=DUREE_CACHE_STATISTIQUES)
        return Response(donnees)


def _valider_parametre(cle, valeur):
    """Contrôle le type attendu ; renvoie la valeur texte à enregistrer."""
    if cle not in PARAMETRES_MODIFIABLES:
        raise ValidationError({cle: ["Paramètre inconnu ou non modifiable."]})
    genre = PARAMETRES_MODIFIABLES[cle][0]
    texte = str(valeur).strip()
    if genre == "entier":
        if not texte.isdigit():
            raise ValidationError({cle: ["Nombre entier positif attendu."]})
    elif genre == "decimal":
        try:
            nombre = float(texte)
        except ValueError as exc:
            raise ValidationError({cle: ["Nombre attendu."]}) from exc
        if not 0 <= nombre <= 100:
            raise ValidationError({cle: ["Doit être compris entre 0 et 100."]})
    elif len(texte) > 500:
        raise ValidationError({cle: ["500 caractères au maximum."]})
    return texte


def _parametres():
    valeurs = dict(ParametreSite.objects.values_list("cle", "valeur"))
    return [
        {"cle": cle, "valeur": valeurs.get(cle), "type": genre, "description": description}
        for cle, (genre, description) in PARAMETRES_MODIFIABLES.items()
    ]


class ParametresAdminView(APIView):
    """Lecture et modification des paramètres du site."""

    permission_classes = [IsAuthenticated, EstAdministrateur]

    @extend_schema(
        tags=["Administration"],
        responses={200: OpenApiTypes.OBJECT, 401: ErreurSerializer, 403: ErreurSerializer},
        operation_id="admin_parametres_retrieve",
        summary="Consulter les paramètres globaux du site",
    )
    def get(self, request):
        """Chaque paramètre modifiable, avec sa valeur (null = valeur par défaut)."""
        return Response(_parametres())

    @extend_schema(
        tags=["Administration"],
        request=OpenApiTypes.OBJECT,
        responses={200: OpenApiTypes.OBJECT, 401: ErreurSerializer, 403: ErreurSerializer,
                   422: ErreurSerializer},
        operation_id="admin_parametres_partial_update",
        summary="Modifier les paramètres globaux du site",
    )
    def patch(self, request):
        """{cle: valeur, ...} : tout ou rien, chaque changement tracé au journal."""
        if not isinstance(request.data, dict) or not request.data:
            raise ValidationError({"parametres": ["Objet {cle: valeur} attendu."]})
        valeurs = {cle: _valider_parametre(cle, v) for cle, v in request.data.items()}
        with transaction.atomic():
            for cle, valeur in valeurs.items():
                ancien = ParametreSite.objects.filter(cle=cle).values_list(
                    "valeur", flat=True
                ).first()
                ParametreSite.objects.update_or_create(
                    cle=cle,
                    defaults={"valeur": valeur, "updated_at": timezone.now(),
                              "description": PARAMETRES_MODIFIABLES[cle][1]},
                )
                JournalModeration.objects.create(
                    moderateur=request.user,
                    action="parametre_modifie",
                    cible_type="parametre",
                    cible_id=0,
                    details=f"{cle} : {ancien!r} → {valeur!r}",
                )
        # Les indicateurs en cache (60 s) se mettront à jour d'eux-mêmes.
        return Response(_parametres())


class EntreeJournalSerializer(serializers.ModelSerializer):
    """Une action de modération ou d'administration."""

    moderateur_id = serializers.IntegerField(read_only=True)
    moderateur_nom = serializers.CharField(source="moderateur.nom", read_only=True)

    class Meta:
        model = JournalModeration
        fields = ("id", "moderateur_id", "moderateur_nom", "action", "cible_type",
                  "cible_id", "details", "created_at")


class JournalView(ListAPIView):
    """Journal complet, du plus récent au plus ancien, filtrable."""

    permission_classes = [IsAuthenticated, EstAdministrateur]
    serializer_class = EntreeJournalSerializer

    @extend_schema(
        tags=["Administration"],
        parameters=[
            OpenApiParameter("action", OpenApiTypes.STR),
            OpenApiParameter("du", OpenApiTypes.DATE),
            OpenApiParameter("au", OpenApiTypes.DATE),
        ],
        operation_id="admin_journal_list",
        summary="Journal de modération et d'administration",
    )
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)

    def get_queryset(self):
        debut, fin = _periode(self.request)
        entrees = JournalModeration.objects.select_related("moderateur").filter(
            _filtre("created_at", debut, fin)
        )
        action = self.request.query_params.get("action")
        if action:
            entrees = entrees.filter(action=action)
        if "id" in self.kwargs:
            if not Utilisateur.objects.filter(
                pk=self.kwargs["id"], role__in=("moderateur", "administrateur")
            ).exists():
                raise NotFound("Modérateur introuvable.")
            entrees = entrees.filter(moderateur_id=self.kwargs["id"])
        return entrees.order_by("-created_at", "-id")


class JournalModerateurView(JournalView):
    """Actions d'un seul modérateur (supervision)."""

    @extend_schema(
        tags=["Administration"],
        operation_id="admin_moderateurs_journal_list",
        summary="Consulter le journal d'actions d'un modérateur (supervision)",
    )
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)
