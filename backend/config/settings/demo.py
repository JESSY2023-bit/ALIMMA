"""Paramètres de la démo hébergée (présentation aux investisseurs, recette).

Même sécurité qu'en production (HTTPS, HSTS, clé secrète longue, proxy,
CORS explicite), mais TOUT l'argent et tous les SMS sont simulés :
- paiements par la passerelle simulée, confirmables avec
  ``/v1/dev/paiements/{ref}/simuler`` ;
- SMS jamais envoyés ; code OTP fixe possible avec ``OTP_CODE_DEMO``.

Le démarrage est refusé si une passerelle de paiement ou un fournisseur SMS
réel est configuré : une démo ne peut pas encaisser ni écrire à de vraies
personnes, même par erreur de configuration.
"""

import os

from .deploye import *  # noqa: F401,F403

MODE_DEMO = True
PAIEMENT_SIMULATION_ACTIVE = True
PAIEMENT_PASSERELLE = os.environ.get("PAIEMENT_PASSERELLE", "simulee").strip().lower()
if PAIEMENT_PASSERELLE != "simulee":
    raise RuntimeError("La démo hébergée n'accepte que la passerelle de paiement simulée.")
if SMS_PROVIDER != "console":  # noqa: F405
    raise RuntimeError("La démo hébergée n'accepte que les SMS simulés (SMS_PROVIDER=console).")
