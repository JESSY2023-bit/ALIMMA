"""Vues authentifiées de gestion du panier Redis."""
from drf_spectacular.utils import OpenApiParameter, OpenApiTypes, extend_schema
from django.db.models import Prefetch, Q
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.exceptions import NotFound, ValidationError
from django.conf import settings
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.serializers import ErreurSerializer
from apps.accounts.permissions import TelephoneVerifie
from apps.accounts.services import code_demo
from apps.catalogue.models import Annonce

from .serializers import (
    CommandeCreationSerializer,
    CommandeSerializer,
    MotifCommandeSerializer,
    RemiseCommandeSerializer,
    PanierArticleEcritureSerializer,
    PanierQuantiteSerializer,
    PanierSerializer,
)
from .etats import transitionner
from .models import Commande, HistoriqueStatutCommande, ParametreSite
from .permissions import PeutAcheter
from .services_commandes import creer_commande, remettre
from .services import construire_panier, enregistrer_contenu, frais_livraison, lire_contenu


def reponse_panier(utilisateur_id):
    """Sérialise le panier recalculé avant de le remettre au renderer JSON."""
    panier = construire_panier(utilisateur_id)
    return Response(PanierSerializer(panier).data)


class PanierView(APIView):
    """Lit ou vide le panier du compte authentifié."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=["Panier & Commandes"],
        responses={200: PanierSerializer, 401: ErreurSerializer},
        operation_id="panier_retrieve",
        summary="Consulter mon panier",
    )
    def get(self, request):
        """Retourne les montants recalculés depuis les annonces actives."""
        return reponse_panier(request.user.id)

    @extend_schema(
        tags=["Panier & Commandes"],
        responses={204: None, 401: ErreurSerializer},
        operation_id="panier_destroy",
        summary="Vider mon panier",
    )
    def delete(self, request):
        """Supprime uniquement la clé Redis du panier authentifié."""
        enregistrer_contenu(request.user.id, {})
        return Response(status=status.HTTP_204_NO_CONTENT)


class PanierArticlesView(APIView):
    """Ajoute une annonce active au panier du compte authentifié."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=["Panier & Commandes"],
        request=PanierArticleEcritureSerializer,
        responses={
            200: PanierSerializer,
            401: ErreurSerializer,
            404: ErreurSerializer,
            422: ErreurSerializer,
        },
        operation_id="panier_articles_create",
        summary="Ajouter un article au panier",
    )
    def post(self, request):
        """Ajoute ou cumule la quantité sans accepter un prix provenant du client."""
        serializer = PanierArticleEcritureSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        annonce_id = serializer.validated_data["annonce_id"]
        try:
            annonce = Annonce.objects.get(pk=annonce_id, statut=Annonce.Statut.ACTIVE)
        except Annonce.DoesNotExist as exc:
            raise NotFound("Annonce active introuvable.") from exc
        if annonce.vendeur_id == request.user.id:
            raise ValidationError("Vous ne pouvez pas ajouter votre propre annonce au panier.")
        contenu = lire_contenu(request.user.id)
        cle = str(annonce_id)
        contenu[cle] = contenu.get(cle, 0) + serializer.validated_data["quantite"]
        enregistrer_contenu(request.user.id, contenu)
        return reponse_panier(request.user.id)


class PanierArticleDetailView(APIView):
    """Modifie ou retire une ligne de panier identifiée par son annonce."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=["Panier & Commandes"],
        request=PanierQuantiteSerializer,
        responses={
            200: PanierSerializer,
            401: ErreurSerializer,
            404: ErreurSerializer,
            422: ErreurSerializer,
        },
        operation_id="panier_articles_partial_update",
        summary="Modifier la quantité d'un article",
    )
    def patch(self, request, annonce_id):
        """Remplace la quantité d'une ligne existante par une valeur strictement positive."""
        serializer = PanierQuantiteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        contenu = lire_contenu(request.user.id)
        cle = str(annonce_id)
        if cle not in contenu:
            raise NotFound("Cet article n'est pas dans votre panier.")
        contenu[cle] = serializer.validated_data["quantite"]
        enregistrer_contenu(request.user.id, contenu)
        return reponse_panier(request.user.id)

    @extend_schema(
        tags=["Panier & Commandes"],
        responses={204: None, 401: ErreurSerializer, 404: ErreurSerializer},
        operation_id="panier_articles_destroy",
        summary="Retirer un article du panier",
    )
    def delete(self, request, annonce_id):
        """Retire une seule ligne sans toucher aux autres articles Redis."""
        contenu = lire_contenu(request.user.id)
        try:
            del contenu[str(annonce_id)]
        except KeyError as exc:
            raise NotFound("Cet article n'est pas dans votre panier.") from exc
        enregistrer_contenu(request.user.id, contenu)
        return Response(status=status.HTTP_204_NO_CONTENT)


class CommandesView(APIView):
    """Liste ou crée les commandes auxquelles participe le compte connecté."""

    permission_classes = [IsAuthenticated]

    def get_permissions(self):
        """Réserve l'achat à un compte vérifié qui n'est pas un compte de gestion."""
        if self.request.method == "POST":
            return [IsAuthenticated(), TelephoneVerifie(), PeutAcheter()]
        return [IsAuthenticated()]

    @extend_schema(
        tags=["Panier & Commandes"],
        parameters=[
            OpenApiParameter("role", OpenApiTypes.STR, enum=["acheteur", "vendeur"]),
            OpenApiParameter("statut", OpenApiTypes.STR, enum=Commande.Statut.values),
        ],
        responses={
            200: CommandeSerializer(many=True),
            401: ErreurSerializer,
            422: ErreurSerializer,
        },
        operation_id="commandes_list",
        summary="Lister mes commandes",
    )
    def get(self, request):
        """Retourne les achats et ventes du compte, filtrables par rôle et statut."""
        role = request.query_params.get("role")
        statut = request.query_params.get("statut")

        if role not in (None, "acheteur", "vendeur"):
            raise ValidationError({"role": "La valeur doit être acheteur ou vendeur."})
        if statut and statut not in Commande.Statut.values:
            raise ValidationError({"statut": "Statut de commande invalide."})

        commandes = Commande.objects.order_by("-created_at").select_related(
            "annonce", "acheteur", "vendeur", "livraison", "code_promo"
        ).prefetch_related(
            "annonce__images",
            "avis",
            Prefetch(
                "historique_statuts",
                queryset=HistoriqueStatutCommande.objects.select_related("acteur"),
            ),
        )
        if role == "acheteur":
            commandes = commandes.filter(acheteur=request.user)
        elif role == "vendeur":
            commandes = commandes.filter(vendeur=request.user)
        else:
            commandes = commandes.filter(Q(acheteur=request.user) | Q(vendeur=request.user))
        if statut:
            commandes = commandes.filter(statut=statut)
        return Response(
            CommandeSerializer(
                commandes, many=True, context={"utilisateur": request.user}
            ).data
        )

    @extend_schema(
        tags=["Panier & Commandes"],
        request=CommandeCreationSerializer,
        responses={
            201: CommandeSerializer,
            401: ErreurSerializer,
            404: ErreurSerializer,
            409: ErreurSerializer,
            422: ErreurSerializer,
        },
        operation_id="commandes_create",
        summary="Passer une commande d'achat direct",
    )
    def post(self, request):
        """Crée la commande, le paiement et la livraison dans une transaction atomique."""
        serializer = CommandeCreationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        commande, message = creer_commande(
            acheteur=request.user,
            donnees=serializer.validated_data,
        )
        donnees_reponse = CommandeSerializer(
            commande, context={"utilisateur": request.user}
        ).data
        if message:
            donnees_reponse["message"] = message
        return Response(donnees_reponse, status=status.HTTP_201_CREATED)


def commande_visible_pour(utilisateur, commande_id):
    """Retourne une commande visible ou une 404 afin de ne pas révéler son existence."""
    queryset = Commande.objects.select_related(
        "annonce", "acheteur", "vendeur", "livraison", "code_promo"
    ).prefetch_related(
        "annonce__images",
        "avis",
        Prefetch(
            "historique_statuts",
            queryset=HistoriqueStatutCommande.objects.select_related("acteur"),
        ),
    )
    if getattr(utilisateur, "role", None) in {"moderateur", "administrateur"}:
        return get_object_or_404(queryset, pk=commande_id)
    filtres = (
        Q(acheteur=utilisateur)
        | Q(vendeur=utilisateur)
        | Q(livraison__livreur=utilisateur)
    )
    return get_object_or_404(queryset, filtres, pk=commande_id)


class CommandeDetailView(APIView):
    """Expose le suivi d'une commande à ses seuls participants métier."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=["Panier & Commandes"],
        responses={200: CommandeSerializer, 401: ErreurSerializer, 404: ErreurSerializer},
        operation_id="commandes_retrieve",
        summary="Consulter le détail et l'historique d'une commande",
    )
    def get(self, request, id):
        """Retourne la commande si l'acteur peut légitimement en suivre l'état."""
        return Response(
            CommandeSerializer(
                commande_visible_pour(request.user, id), context={"utilisateur": request.user}
            ).data
        )


class CommandeActionView(APIView):
    """Délègue les actions HTTP à la machine d'états transactionnelle."""

    permission_classes = [IsAuthenticated]
    actions = {
        "accepter": Commande.Statut.ACCEPTEE,
        "refuser": Commande.Statut.ANNULEE,
        "annuler": Commande.Statut.ANNULEE,
        "expedier": Commande.Statut.EXPEDIEE,
        "confirmer-reception": Commande.Statut.TERMINEE,
    }

    @extend_schema(
        tags=["Panier & Commandes"],
        request=MotifCommandeSerializer,
        responses={
            200: CommandeSerializer,
            401: ErreurSerializer,
            404: ErreurSerializer,
            409: ErreurSerializer,
            422: ErreurSerializer,
        },
        summary="Faire évoluer une commande dans son cycle d'achat direct",
    )
    def post(self, request, id, action):
        """Valide le motif du refus puis applique la transition demandée."""
        commande = commande_visible_pour(request.user, id)
        motif = None
        if action == "refuser":
            serializer = MotifCommandeSerializer(data=request.data)
            serializer.is_valid(raise_exception=True)
            motif = serializer.validated_data["motif"]
        commande = transitionner(commande, self.actions[action], request.user, motif)
        # La transition recharge l'objet verrouillé ; ce nouveau chargement
        # préserve le format complet, notamment l'historique fraîchement créé.
        return Response(
            CommandeSerializer(
                commande_visible_pour(request.user, commande.id),
                context={"utilisateur": request.user},
            ).data
        )


class RemiseCommandeView(APIView):
    """Le vendeur (ou le livreur) déclare la remise avec le code de l'acheteur."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=["Panier & Commandes"],
        request=RemiseCommandeSerializer,
        responses={200: CommandeSerializer, 401: ErreurSerializer, 404: ErreurSerializer,
                   409: ErreurSerializer, 422: ErreurSerializer},
        operation_id="commandes_remettre_create",
        summary="Déclarer la remise de l'article avec le code de l'acheteur",
    )
    def post(self, request, id):
        """Vérifie le code puis fait passer la commande « livree »."""
        commande = commande_visible_pour(request.user, id)
        serializer = RemiseCommandeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        remettre(
            commande=commande,
            acteur=request.user,
            code=serializer.validated_data["code_remise"],
        )
        return Response(
            CommandeSerializer(
                commande_visible_pour(request.user, id), context={"utilisateur": request.user}
            ).data
        )


class ParametresPublicsView(APIView):
    """Valeurs que l'application affiche avant toute commande (tunnel d'achat)."""

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_scope = "public"

    @extend_schema(
        tags=["Panier & Commandes"],
        auth=[],
        responses={200: OpenApiTypes.OBJECT},
        operation_id="parametres_publics_retrieve",
        summary="Paramètres publics (frais, délais)",
    )
    def get(self, request):
        """Frais de livraison par défaut, délais du cycle de commande, liens légaux."""
        # Liens réglés par l'administrateur (admin/parametres) ; null tant
        # qu'ils ne sont pas renseignés.
        liens = dict(
            ParametreSite.objects.filter(cle__in=("cgu_url", "mentions_legales_url"))
            .exclude(valeur="")
            .values_list("cle", "valeur")
        )
        return Response(
            {
                "cgu_url": liens.get("cgu_url"),
                "mentions_legales_url": liens.get("mentions_legales_url"),
                "frais_livraison_fcfa": frais_livraison(),
                "delai_paiement_minutes": settings.PAIEMENT_EXPIRATION_MINUTES,
                "delai_reponse_vendeur_heures": 24,
                "delai_confirmation_heures": settings.SEQUESTRE_DELAI_CONFIRMATION_HEURES,
                "delai_reponse_litige_heures": settings.LITIGE_DELAI_REPONSE_HEURES,
                # Mode démo seulement (SMS simulés) : le front l'affiche sous
                # la saisie du code. null dès que les SMS sont réels.
                "otp_code_demo": code_demo(),
                # Démo hébergée : paiements et SMS simulés (bandeau côté front).
                "mode_demo": settings.MODE_DEMO,
            }
        )
