"""Paramètres de production (vrais paiements, vrais SMS)."""

import os

from .deploye import *  # noqa: F401,F403

# Aucun paiement ne peut être simulé en production, et la passerelle doit être
# réelle : une configuration oubliée doit bloquer le démarrage, pas encaisser
# de faux paiements.
PAIEMENT_SIMULATION_ACTIVE = False
PAIEMENT_PASSERELLE = os.environ.get("PAIEMENT_PASSERELLE", "notchpay").strip().lower()
if PAIEMENT_PASSERELLE == "simulee":
    raise RuntimeError("La passerelle de paiement simulée est interdite en production.")
# Même principe pour le code OTP de démonstration : jamais en production.
if OTP_CODE_DEMO:  # noqa: F405
    raise RuntimeError("OTP_CODE_DEMO est interdit en production.")
