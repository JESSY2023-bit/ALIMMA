"""Efface les codes OTP déjà enregistrés en clair dans la table notifications.

Jusqu'ici, le code envoyé par SMS était copié dans ``notifications.contexte``.
Quiconque lisait la base (ou une sauvegarde) pouvait donc utiliser un code
encore valide. Désormais le code ne passe que par Redis (voir
``notifications.services.notifier``, paramètre ``contexte_secret``).

Cette migration retire la clé « code » des notifications OTP existantes et la
remplace par la trace ``champs_secrets: ["code"]``, comme pour les nouvelles.
Irréversible par nature : un code effacé ne se reconstitue pas.
"""
from django.db import migrations

EFFACER_CODES = """
UPDATE notifications
SET contexte = (contexte - 'code') || '{"champs_secrets": ["code"]}'::jsonb
WHERE gabarit = 'otp' AND contexte ? 'code';
"""


class Migration(migrations.Migration):

    dependencies = [
        ("notifications", "0001_initial"),
    ]

    operations = [
        migrations.RunSQL(EFFACER_CODES, reverse_sql=migrations.RunSQL.noop),
    ]
