// Textes des pages légales (D-100). PROJETS à faire valider par un juriste avant la mise
// en production : ils reprennent la maquette, corrigée pour décrire le MVP réel
// (pas d'acompte, pas de vérification vendeur avant le financement). Les informations de
// la société encore inconnues sont marquées « à compléter » plutôt qu'inventées.
// Les délais viennent de GET /parametres/publics (p) pour rester justes.

export const PAGES_LEGALES = [
  { slug: 'cgu', court: 'CGU', titre: 'Conditions générales d’utilisation', icon: 'gavel' },
  { slug: 'cgv', court: 'CGV', titre: 'Conditions générales de vente', icon: 'sell' },
  { slug: 'confidentialite', court: 'Confidentialité', titre: 'Politique de confidentialité', icon: 'shield_person' },
  { slug: 'mentions-legales', court: 'Mentions légales', titre: 'Mentions légales', icon: 'domain' },
];

export const VERSION_LEGALE = 'Projet · version du 10 décembre 2026';

export function contenuLegal(slug, p) {
  switch (slug) {
    case 'cgu':
      return {
        essentiel: [
          'Inscription avec un numéro de téléphone camerounais (+237).',
          'Le vendeur n’est payé qu’après la remise de l’article, quand l’acheteur donne son code de remise.',
          'Les échanges et paiements hors plateforme ne sont pas couverts par ALIMMA.',
        ],
        articles: [
          ['Objet', 'Les présentes conditions régissent l’utilisation de la plateforme ALIMMA, place de marché en ligne permettant aux particuliers et aux professionnels résidant au Cameroun d’acheter et de vendre des biens.'],
          ['Inscription et compte', 'L’inscription requiert un numéro de téléphone camerounais valide (+237), vérifié par un code SMS ; l’e-mail est facultatif. L’utilisateur est responsable de la confidentialité de son mot de passe et de toute activité réalisée depuis son compte.'],
          ['Publication d’annonces', 'Chaque annonce est vérifiée par l’équipe de modération avant publication. Sont interdits notamment les articles contrefaits, dangereux ou illicites, ainsi que la mention de coordonnées dans les annonces. Une annonce peut être refusée ou retirée avec un motif.'],
          ['Paiement protégé', `Les paiements par Mobile Money (MTN, Orange) sont conservés par ALIMMA jusqu’à la remise de l’article contre le code de remise de l’acheteur, puis versés au vendeur, commission déduite, à la confirmation de réception ou ${p.confirmation} h après la remise sans litige. Une commande non payée dans les ${p.paiement} minutes est annulée. Le paiement à la livraison se fait en espèces, au vendeur, après vérification de l’article.`],
          ['Remise et livraison', `La remise se fait en main propre ou par livraison assurée par le vendeur. Le vendeur dispose de ${p.vendeur} h pour accepter une commande ; sans réponse, elle est annulée et l’acheteur remboursé s’il avait payé.`],
          ['Litiges', `L’acheteur peut ouvrir un litige dans les ${p.confirmation} h qui suivent la remise. Le paiement est alors gelé ; le vendeur dispose de ${p.litige} h pour répondre, puis l’équipe de modération décide du remboursement de l’acheteur ou du paiement du vendeur.`],
          ['Données personnelles', 'Les données sont traitées conformément à la loi n° 2024/017 relative à la protection des données à caractère personnel et à la politique de confidentialité d’ALIMMA.'],
          ['Droit applicable', 'Les présentes conditions sont soumises au droit camerounais, notamment à la loi n° 2010/021 régissant le commerce électronique. Tout litige relève des juridictions compétentes de Douala.'],
        ],
      };
    case 'cgv':
      return {
        essentiel: [
          'Une commande porte sur une seule annonce, achetée directement au vendeur.',
          'Le prix affiché est fixé par le vendeur ; les frais de livraison sont indiqués avant le paiement.',
          'ALIMMA perçoit une commission sur les ventes payées par l’intermédiaire de la plateforme, déduite du montant versé au vendeur.',
        ],
        articles: [
          ['Rôle d’ALIMMA', 'ALIMMA met en relation acheteurs et vendeurs et sécurise le paiement. Le contrat de vente est conclu entre l’acheteur et le vendeur.'],
          ['Prix et frais', `Les prix sont exprimés en francs CFA (FCFA). Les frais de livraison${p.frais != null ? ` (${p.frais} FCFA par commande)` : ''} et le total sont affichés avant la confirmation de la commande.`],
          ['Commande', 'La commande est passée depuis la fiche de l’annonce (« Acheter en sécurité »). Elle est confirmée par le paiement Mobile Money, ou directement en cas de paiement à la livraison, puis acceptée par le vendeur.'],
          ['Annulation et remboursement', 'Une commande refusée par le vendeur, non acceptée à temps ou annulée avant la remise est remboursée sur le compte Mobile Money qui a payé. Un litige tranché en faveur de l’acheteur donne lieu au même remboursement.'],
          ['Obligations du vendeur', 'Le vendeur décrit l’article fidèlement, le remet dans l’état annoncé et ne demande jamais de paiement en dehors de la plateforme.'],
        ],
      };
    case 'confidentialite':
      return {
        essentiel: [
          'Nous collectons le strict nécessaire : téléphone, nom, et ce que vous publiez.',
          'Votre numéro n’apparaît jamais dans les annonces ; il n’est montré qu’à un acheteur connecté qui demande à vous contacter.',
          'Vous pouvez demander l’accès, la rectification ou la suppression de vos données.',
        ],
        articles: [
          ['Données collectées', 'Numéro de téléphone, nom, e-mail facultatif, annonces et photos publiées, commandes, adresses de remise, avis et signalements.'],
          ['Finalités', 'Créer et sécuriser votre compte, permettre l’achat et la vente, sécuriser les paiements, traiter les litiges et lutter contre la fraude.'],
          ['Partage', 'Le numéro du vendeur n’est communiqué qu’à un acheteur connecté qui le demande, avec une limite quotidienne pour empêcher la collecte. Les paiements sont traités par les opérateurs Mobile Money. Aucune donnée n’est vendue.'],
          ['Conservation', 'Les données sont conservées tant que le compte est actif, puis le temps exigé par les obligations légales et comptables.'],
          ['Vos droits', 'Conformément à la loi n° 2024/017, vous pouvez accéder à vos données, les rectifier ou en demander la suppression. Coordonnées du responsable du traitement : à compléter.'],
        ],
      };
    case 'mentions-legales':
      return {
        essentiel: ['ALIMMA est une place de marché en ligne exploitée au Cameroun.'],
        articles: [
          ['Éditeur', 'ALIMMA, Douala, Cameroun. Forme juridique, capital, RCCM et NIU : à compléter.'],
          ['Directeur de la publication', 'À compléter.'],
          ['Hébergement', 'À compléter.'],
          ['Cadre légal', 'Loi n° 2010/021 régissant le commerce électronique ; loi n° 2010/012 relative à la cybersécurité et à la cybercriminalité ; loi n° 2024/017 relative à la protection des données à caractère personnel.'],
        ],
      };
    default:
      return null;
  }
}
