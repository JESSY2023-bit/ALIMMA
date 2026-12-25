// src/pages/PaiementCommande.jsx — Attente de validation Mobile Money (D-055).
// Route : /commandes/:id/paiement, juste après le tunnel.
//
// Le backend a envoyé une invite USSD sur le téléphone de l'acheteur. On lit
// GET /v1/commandes/{id}/paiement toutes les 5 s (useStatutPaiement) jusqu'à :
//   - « paye »    → la commande passe « attente_vendeur » : écran de succès ;
//   - « echoue »  → l'acheteur peut relancer jusqu'à `expire_at` (15 min) ;
//   - expiration  → la commande sera annulée par le système, l'annonce revient en vente.
import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useCommande, usePayerCommande, useSimulerPaiement, useStatutPaiement } from '../hooks/useCommandes';
import { Button, Icon, Input, Logo, Spinner } from '../components/ui';
import { simulationDisponible } from '../services/paiements';
import { numeroPaiementSchema } from '../schemas/checkoutSchema';
import { formatMSS } from '../hooks/useCountdown';
import { formatFcfa, loadAdresse, numeroCommande } from '../utils/checkout';
import { OPERATEURS } from '../config/statuts';
import { apiMessage } from '../utils/apiErrors';

/** Heure courante rafraîchie chaque seconde (pour le compte à rebours). */
function useMaintenant(actif) {
  const [maintenant, setMaintenant] = useState(() => Date.now());
  useEffect(() => {
    if (!actif) return undefined;
    const t = setInterval(() => setMaintenant(Date.now()), 1000);
    return () => clearInterval(t);
  }, [actif]);
  return maintenant;
}

export default function PaiementCommande() {
  const { id } = useParams();
  const { state } = useLocation();
  const { data: commande } = useCommande(id);
  const { data: p, isLoading, isError } = useStatutPaiement(id);
  const payer = usePayerCommande(id);
  const simuler = useSimulerPaiement(id);

  const [numero, setNumero] = useState(() => loadAdresse()?.telephone_contact ?? '');
  const [operateur, setOperateur] = useState(null);
  const [erreur, setErreur] = useState(state?.erreurEnvoi ?? '');

  const expireAt = p?.expire_at ? new Date(p.expire_at).getTime() : null;
  const maintenant = useMaintenant(Boolean(expireAt) && p?.statut !== 'paye');
  const reste = expireAt ? Math.max(0, Math.round((expireAt - maintenant) / 1000)) : null;
  const expire = reste === 0;

  if (isLoading) return <Cadre><div className="py-state"><Spinner /> Lecture du paiement…</div></Cadre>;
  if (isError || !p) {
    return (
      <Cadre>
        <div className="py-state">
          <Icon name="error" size={40} />
          <p>Paiement introuvable.</p>
          <Link to="/mes-commandes" className="tn-btn-outline">Mes commandes</Link>
        </div>
      </Cadre>
    );
  }

  const op = operateur ?? p.operateur ?? 'mtn';
  const nomOp = OPERATEURS[op]?.label ?? 'Mobile Money';
  const enAttente = p.statut === 'en_attente' && p.reference && p.statut_tentative === 'en_attente' && !expire;

  const relancer = (e) => {
    e.preventDefault();
    const r = numeroPaiementSchema.safeParse(numero);
    if (!r.success) { setErreur(r.error.issues[0].message); return; }
    setErreur('');
    payer.mutate({ telephone: `+237${r.data}`, operateur: op }, { onError: (err) => setErreur(apiMessage(err)) });
  };

  // ───── Succès ─────
  if (p.statut === 'paye') {
    return (
      <Cadre>
        <div className="py-card py-card--ok" role="status">
          <span className="py-icon py-icon--ok"><Icon name="check" size={40} /></span>
          <h1>Paiement reçu</h1>
          <p><strong>{formatFcfa(p.montant)}</strong> bloqués en sécurité par ALIMMA. Le vendeur est prévenu et a 24 h pour accepter.</p>
          <p className="py-fine">L’argent ne lui sera versé qu’après votre confirmation de réception.</p>
          <Link to={`/commandes/${id}?confirmation=1`} className="ui-btn ui-btn--primary ui-btn--lg">Suivre ma commande</Link>
        </div>
      </Cadre>
    );
  }

  // ───── Délai dépassé ─────
  if (expire) {
    return (
      <Cadre>
        <div className="py-card" role="status">
          <span className="py-icon py-icon--ko"><Icon name="timer_off" size={40} /></span>
          <h1>Délai de paiement dépassé</h1>
          <p>La commande {commande ? numeroCommande(commande) : ''} va être annulée automatiquement et l’article remis en vente. Aucun montant n’a été prélevé.</p>
          <div className="py-actions">
            {commande?.annonce_id && <Link to={`/annonces/${commande.annonce_id}`} className="ui-btn ui-btn--primary">Revoir l’annonce</Link>}
            <Link to="/mes-commandes" className="tn-btn-outline">Mes commandes</Link>
          </div>
        </div>
      </Cadre>
    );
  }

  return (
    <Cadre>
      <div className="py-card">
        {enAttente ? (
          <>
            <span className="py-icon py-icon--wait"><Spinner /></span>
            <h1>Validez le paiement sur votre téléphone</h1>
            <p>Une demande de <strong>{formatFcfa(p.montant)}</strong> a été envoyée via {nomOp}. Composez votre code secret pour confirmer.</p>
            <ol className="py-steps">
              <li>Une fenêtre {nomOp} s’ouvre sur votre téléphone.</li>
              <li>Vérifiez le montant : {formatFcfa(p.montant)}.</li>
              <li>Saisissez votre code secret Mobile Money.</li>
            </ol>
          </>
        ) : (
          <>
            <span className="py-icon py-icon--ko"><Icon name="error" size={40} /></span>
            <h1>{p.reference ? 'Le paiement n’a pas abouti' : 'La demande n’a pas pu être envoyée'}</h1>
            <p>Solde insuffisant, code erroné ou demande ignorée ? Vous pouvez réessayer, éventuellement avec un autre numéro. Rien n’a été prélevé.</p>
          </>
        )}

        {reste != null && (
          <p className={`py-timer${reste < 60 ? ' py-timer--late' : ''}`} aria-live="polite">
            <Icon name="schedule" size={18} /> Expire dans <strong>{formatMSS(reste)}</strong>
          </p>
        )}

        {erreur && <div className="tn-alert" role="alert"><Icon name="error" size={20} /><span>{erreur}</span></div>}

        <form className="py-resend" onSubmit={relancer}>
          <div className="py-ops" role="radiogroup" aria-label="Opérateur">
            {Object.entries(OPERATEURS).map(([cle, o]) => (
              <button key={cle} type="button" role="radio" aria-checked={op === cle} className={`py-op${op === cle ? ' is-selected' : ''}`} onClick={() => setOperateur(cle)}>
                {o.label}
              </button>
            ))}
          </div>
          <Input label="Numéro à débiter" type="tel" inputMode="tel" prefixText="+237" value={numero} onChange={(e) => setNumero(e.target.value)} />
          <Button type="submit" variant={enAttente ? 'secondary' : 'primary'} loading={payer.isPending} fullWidth>
            <Icon name="refresh" size={18} /> {enAttente ? 'Renvoyer la demande' : 'Réessayer le paiement'}
          </Button>
        </form>

        {/* Démo / développement : simule la réponse de l'opérateur (route absente en production). */}
        {simulationDisponible() && p.reference && p.statut_tentative === 'en_attente' && (
          <div className="py-sim" aria-label="Simulation du paiement">
            <p><Icon name="science" size={16} /> Mode démo : simuler la réponse de l’opérateur</p>
            <div>
              {[['succes', 'Succès'], ['echec', 'Échec'], ['expiration', 'Expiration']].map(([r, l]) => (
                <button key={r} type="button" className="tn-btn-outline" disabled={simuler.isPending}
                  onClick={() => simuler.mutate({ reference: p.reference, resultat: r }, { onError: (err) => setErreur(apiMessage(err)) })}>
                  {l}
                </button>
              ))}
            </div>
          </div>
        )}

        <Link to={`/commandes/${id}`} className="py-link">Voir la commande</Link>
      </div>
    </Cadre>
  );
}

/** Cadre épuré du tunnel : logo et mention « Paiement sécurisé ». */
function Cadre({ children }) {
  return (
    <div className="tn">
      <header className="tn-header">
        <div className="tn-header__in">
          <Link to="/" aria-label="ALIMMA — accueil"><Logo /></Link>
          <span className="tn-secure"><Icon name="lock" filled size={18} /> <span>Paiement sécurisé</span></span>
        </div>
      </header>
      <main className="py-main">{children}</main>
    </div>
  );
}
