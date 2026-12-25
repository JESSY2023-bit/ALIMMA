// src/pages/Aide.jsx — Centre d'aide (maquette D-116, MVP).
// Les réponses décrivent les règles réelles du backend (docs/BACKEND.md §5) ; les délais
// viennent de GET /parametres/publics pour rester justes si l'admin les change.
// Pas de formulaire de contact : aucune route d'assistance au MVP (noté dans FRONTEND_ECARTS).
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../components/ui/Icon';
import { useParametresPublics } from '../hooks/useParametres';
import { formatFcfa } from '../utils/checkout';

const RUBRIQUES = [
  { id: 'acheter', label: 'Acheter', icon: 'shopping_bag' },
  { id: 'vendre', label: 'Vendre', icon: 'sell' },
  { id: 'paiement', label: 'Paiement et livraison', icon: 'payments' },
  { id: 'compte', label: 'Compte et sécurité', icon: 'shield_person' },
];

const ETAPES = {
  achat: [
    { icon: 'search', titre: 'Trouvez', texte: 'Chaque annonce est vérifiée par notre équipe avant publication.' },
    { icon: 'verified_user', titre: 'Achetez', texte: 'Touchez « Acheter en sécurité », choisissez main propre ou livraison par le vendeur.' },
    { icon: 'lock', titre: 'Payez protégé', texte: 'MTN MoMo ou Orange Money : l’argent reste bloqué jusqu’à la remise de votre code.' },
    { icon: 'inventory', titre: 'Recevez et vérifiez', texte: 'Le vendeur n’est payé qu’après la remise, quand vous lui donnez votre code.' },
  ],
  vente: [
    { icon: 'photo_camera', titre: 'Publiez', texte: 'Photos, prix, description : l’annonce est vérifiée puis mise en ligne.' },
    { icon: 'notifications_active', titre: 'Acceptez', texte: 'Vous recevez la commande et l’acceptez, ou la refusez avec un motif.' },
    { icon: 'handshake', titre: 'Remettez', texte: 'À la remise, l’acheteur vous donne son code : saisissez-le pour valider.' },
    { icon: 'account_balance_wallet', titre: 'Soyez payé', texte: 'L’argent arrive sur votre compte Mobile Money, commission déduite.' },
  ],
};

// Réponses construites avec les délais réels.
const questions = (p) => [
  { r: 'paiement', q: 'Quand le vendeur reçoit-il mon argent ?',
    a: `Après la remise : quand vous lui donnez votre code de remise et confirmez la réception, ou automatiquement ${p.confirmation} h après la remise si vous n’ouvrez pas de litige.` },
  { r: 'acheter', q: 'Que faire si l’article ne correspond pas ?',
    a: `Ouvrez un litige depuis votre commande dans les ${p.confirmation} h qui suivent la remise, avec des photos. L’argent est gelé ; le vendeur a ${p.litige} h pour répondre, puis notre équipe décide : remboursement ou paiement du vendeur.` },
  { r: 'paiement', q: 'Combien coûte la livraison ?',
    a: p.frais != null ? `Les frais de livraison sont de ${formatFcfa(p.frais)} par commande. Ils sont affichés avant de payer, avec le total.` : 'Les frais de livraison sont affichés avant de payer, avec le total.' },
  { r: 'paiement', q: 'Puis-je payer à la livraison ?',
    a: 'Oui : choisissez « Paiement à la livraison » et payez en espèces au vendeur, après avoir vérifié l’article. Avec Mobile Money, l’argent est en plus bloqué par ALIMMA jusqu’à la remise.' },
  { r: 'paiement', q: 'Combien de temps ai-je pour payer ?',
    a: `${p.paiement} minutes après la commande. Passé ce délai, la commande est annulée et l’article redevient disponible.` },
  { r: 'vendre', q: 'Combien de temps ai-je pour accepter une commande ?',
    a: `${p.vendeur} h. Sans réponse, la commande est annulée et l’acheteur remboursé s’il avait payé.` },
  { r: 'vendre', q: 'Pourquoi mon annonce n’est-elle pas encore en ligne ?',
    a: 'Chaque annonce est vérifiée par un modérateur avant publication. Si elle est refusée, le motif s’affiche dans « Mes annonces » : corrigez-la et renvoyez-la.' },
  { r: 'compte', q: 'Je n’ai pas reçu le code SMS.',
    a: 'Vérifiez le numéro saisi, puis touchez « Renvoyer le code ». Le numéro doit être camerounais (+237).' },
  { r: 'compte', q: 'J’ai oublié mon mot de passe.',
    a: 'Sur la page de connexion, touchez « Mot de passe oublié ? » : un code SMS vous permet d’en choisir un nouveau.' },
  { r: 'acheter', q: 'Comment signaler une annonce suspecte ?',
    a: 'Sur la fiche de l’annonce, touchez « Signaler cette annonce » et choisissez le motif. Notre équipe la vérifie.' },
];

const REFLEXES = [
  { icon: 'block', titre: 'Ne payez jamais en dehors d’ALIMMA', texte: 'Pas de transfert Mobile Money direct au vendeur : vous perdez la protection.' },
  { icon: 'pin', titre: 'Ne partagez jamais votre code secret', texte: 'Ni ALIMMA ni un vendeur ne vous demandera votre code Mobile Money ou votre code SMS.' },
  { icon: 'inventory_2', titre: 'Vérifiez avant de donner votre code', texte: 'Testez l’article devant le vendeur : votre code de remise déclenche son paiement.' },
  { icon: 'price_check', titre: 'Méfiez-vous des prix trop bas', texte: 'Un téléphone récent à moitié prix est presque toujours une arnaque.' },
  { icon: 'receipt_long', titre: 'Gardez vos preuves', texte: 'Photos de l’article et échanges : ils servent en cas de litige.' },
];

export default function Aide() {
  const { data: params } = useParametresPublics();
  const [recherche, setRecherche] = useState('');
  const [rubrique, setRubrique] = useState(null);
  const [vue, setVue] = useState('achat');
  const [ouverte, setOuverte] = useState(0);

  const faq = useMemo(() => questions({
    confirmation: params?.delai_confirmation_heures ?? 72,
    litige: params?.delai_reponse_litige_heures ?? 48,
    paiement: params?.delai_paiement_minutes ?? 15,
    vendeur: params?.delai_reponse_vendeur_heures ?? 24,
    frais: params?.frais_livraison_fcfa ?? null,
  }), [params]);

  // Recherche sans accents ni majuscules, dans la question et la réponse.
  const norm = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const visibles = faq.filter((f) => (!rubrique || f.r === rubrique) && (!recherche.trim() || norm(f.q + ' ' + f.a).includes(norm(recherche.trim()))));
  const compte = (id) => faq.filter((f) => f.r === id).length;

  return (
    <div className="aide">
      <section className="aide__hero">
        <div className="site-wrap">
          <p className="aide__eyebrow">CENTRE D’AIDE ALIMMA</p>
          <h1 className="aide__titre">Acheter et vendre en confiance</h1>
          <label className="aide__recherche">
            <Icon name="search" />
            <span className="sr-only">Rechercher dans l’aide</span>
            <input type="search" value={recherche} onChange={(e) => { setRecherche(e.target.value); setOuverte(0); }}
              placeholder="Livraison, Mobile Money, litige…" />
          </label>
        </div>
      </section>

      <div className="site-wrap aide__corps">
        <div className="aide__rubriques" role="group" aria-label="Rubriques">
          {RUBRIQUES.map((r) => (
            <button key={r.id} type="button" className="aide__rubrique" aria-pressed={rubrique === r.id}
              onClick={() => { setRubrique(rubrique === r.id ? null : r.id); setOuverte(0); document.getElementById('faq')?.scrollIntoView({ behavior: 'smooth' }); }}>
              <span className="aide__rubrique-icone"><Icon name={r.icon} /></span>
              <strong>{r.label}</strong>
              <small>{compte(r.id)} question{compte(r.id) > 1 ? 's' : ''}</small>
            </button>
          ))}
        </div>

        <section aria-labelledby="aide-comment">
          <div className="aide__entete">
            <h2 className="t-h2" id="aide-comment">Comment ça marche</h2>
            <div className="aide__bascule" role="group" aria-label="Parcours">
              <button type="button" aria-pressed={vue === 'achat'} onClick={() => setVue('achat')}>J’achète</button>
              <button type="button" aria-pressed={vue === 'vente'} onClick={() => setVue('vente')}>Je vends</button>
            </div>
          </div>
          <ol className="aide__etapes">
            {ETAPES[vue].map((e, i) => (
              <li key={e.titre} className="aide__etape">
                <span className="aide__etape-tete"><Icon name={e.icon} /><b aria-hidden="true">0{i + 1}</b></span>
                <h3>{e.titre}</h3>
                <p>{e.texte}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="aide__promesse" aria-labelledby="aide-reflexes">
          <div>
            <span className="aide__pastille"><Icon name="verified_user" size={16} /> Notre promesse</span>
            <h2 id="aide-reflexes">5 réflexes pour ne jamais se faire arnaquer</h2>
            <p>Chaque annonce est vérifiée avant publication, et vous ne payez le vendeur qu’après avoir vérifié l’article. Il ne reste qu’à garder ces réflexes.</p>
          </div>
          <ul>
            {REFLEXES.map((r) => (
              <li key={r.titre}><span><Icon name={r.icon} size={20} /></span><div><strong>{r.titre}</strong><p>{r.texte}</p></div></li>
            ))}
          </ul>
        </section>

        <section id="faq" className="aide__faq" aria-labelledby="aide-faq">
          <div className="aide__entete">
            <h2 className="t-h2" id="aide-faq">Questions fréquentes{rubrique ? ` · ${RUBRIQUES.find((r) => r.id === rubrique).label}` : ''}</h2>
            {(rubrique || recherche) && (
              <button type="button" className="ui-link" onClick={() => { setRubrique(null); setRecherche(''); }}>Toutes les questions</button>
            )}
          </div>
          {visibles.length === 0 ? (
            <p className="aide__vide">Aucune question ne correspond à « {recherche} ». Essayez « paiement », « litige » ou « livraison ».</p>
          ) : (
            <div className="aide__questions">
              {visibles.map((f, i) => (
                <div key={f.q} className="aide__question" data-ouverte={ouverte === i || undefined}>
                  <h3>
                    <button type="button" aria-expanded={ouverte === i} onClick={() => setOuverte(ouverte === i ? -1 : i)}>
                      {f.q}<Icon name={ouverte === i ? 'remove' : 'add'} />
                    </button>
                  </h3>
                  {ouverte === i && <p>{f.a}</p>}
                </div>
              ))}
            </div>
          )}
          <aside className="aide__suite">
            <Icon name="support_agent" />
            <div>
              <strong>Un problème avec une commande ?</strong>
              <p>Ouvrez-la dans « Mes commandes » : vous y trouverez son suivi et, après la remise, le bouton pour signaler un problème.</p>
            </div>
            <Link to="/mes-commandes" className="ui-btn ui-btn--primary">Mes commandes</Link>
          </aside>
        </section>
      </div>
    </div>
  );
}
