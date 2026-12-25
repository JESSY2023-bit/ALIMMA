// src/pages/Checkout.jsx — Tunnel d'achat direct en 3 étapes (D-051 v2) :
// Remise → Paiement → Récapitulatif. Une commande = une annonce = un vendeur.
// Rendu hors MainLayout (en-tête épuré : logo, étapes, « Paiement sécurisé »).
//
// Déroulé côté API :
//   1. POST /v1/commandes  (mode_paiement « mobile_money » ou « cod »)
//   2. Mobile Money : POST /v1/commandes/{id}/paiement { telephone, operateur },
//      puis l'écran d'attente /commandes/{id}/paiement interroge le statut.
//   3. Paiement à la livraison : la commande attend directement le vendeur.
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useAnnonceDetail } from '../hooks/useAnnonceDetail';
import { useCreerCommande } from '../hooks/useCommandes';
import { useParametresPublics } from '../hooks/useParametres';
import { useAuthContext } from '../hooks/useAuthContext';
import { payerCommande } from '../services/paiements';
import { numeroPaiementSchema, remiseSchema } from '../schemas/checkoutSchema';
import { Button, Icon, Input, Logo } from '../components/ui';
import { raisonBlocageAchat } from '../utils/achat';
import AnnonceIndisponible from '../components/annonce/AnnonceIndisponible';
import { fixImageUrl } from '../utils/image';
import { apiCode, apiMessage, fieldError } from '../utils/apiErrors';
import {
  MODE_PAIEMENT_COD, MODE_PAIEMENT_MOMO, formatFcfa, loadAdresse, loadPromo, saveAdresse, savePromo,
} from '../utils/checkout';
import { MODE_REMISE } from '../config/statuts';
import LienLegal from '../components/layout/LienLegal';

const STEPS = ['Remise', 'Paiement', 'Récapitulatif'];

// MoMo est proposé par défaut (audit v2) ; le paiement à la livraison reste possible.
const METHODS = [
  { id: 'mtn', label: 'MTN Mobile Money', hint: 'Recommandé · argent bloqué jusqu’à réception', badge: 'MoMo', tone: 'mtn' },
  { id: 'orange', label: 'Orange Money', hint: 'Argent bloqué jusqu’à réception', badge: 'OM', tone: 'om' },
  { id: 'cod', label: 'Paiement à la livraison', hint: 'En espèces, à la remise', badge: 'FCFA', tone: 'cash' },
];
const METHOD_LABEL = { cod: 'Paiement à la livraison, en espèces', mtn: 'MTN Mobile Money', orange: 'Orange Money' };

// Messages clairs pour les refus métier de POST /commandes.
const MESSAGES_REFUS = {
  STAFF_CANNOT_ORDER: 'Les comptes modérateur et administrateur ne peuvent pas acheter.',
  PHONE_NOT_VERIFIED: 'Vérifiez d’abord votre numéro de téléphone (code SMS) pour pouvoir acheter.',
  CONFLICT: 'Cette annonce vient d’être réservée par un autre acheteur. Elle n’est plus disponible.',
};

export default function Checkout() {
  const { annonceId } = useParams();
  const navigate = useNavigate();
  const { user, peutAcheter } = useAuthContext();
  const { data: annonce, isLoading, isError, error, refetch } = useAnnonceDetail(annonceId);
  const creerCommande = useCreerCommande();
  // Frais de livraison et délais du site (GET /parametres/publics, sans connexion).
  const { data: parametres } = useParametresPublics();

  // Adresse mémorisée → l'étape Paiement s'ouvre directement (« un clic suffit »).
  const [adresse, setAdresse] = useState(() => loadAdresse());
  const [step, setStep] = useState(() => (loadAdresse()?.mode_remise ? 2 : 1));
  const [method, setMethod] = useState('mtn');
  // Le numéro à débiter est prérempli avec le contact de la remise.
  const [numero, setNumero] = useState(() => loadAdresse()?.telephone_contact ?? '');
  const [numeroErreur, setNumeroErreur] = useState('');
  const [promoInput, setPromoInput] = useState(() => loadPromo());
  const [promo, setPromo] = useState(() => loadPromo());
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);

  const form = useForm({
    resolver: zodResolver(remiseSchema),
    mode: 'onTouched',
    defaultValues: {
      mode_remise: adresse?.mode_remise ?? 'main_propre',
      nom_complet: adresse?.nom_complet ?? user?.nom ?? '',
      telephone_contact: adresse?.telephone_contact ?? String(user?.telephone || '').replace(/^\+?237/, ''),
      ville: adresse?.ville ?? 'Douala',
      quartier: adresse?.quartier ?? '',
      repere: adresse?.repere ?? '',
    },
  });
  const { register, handleSubmit, watch, setValue, formState: { errors } } = form;
  const modeRemise = watch('mode_remise');

  if (isLoading) return <div className="tn tn--center"><p>Chargement de votre commande…</p></div>;
  // Annonce réservée, vendue ou retirée entre-temps : on l'explique au lieu de renvoyer à l'accueil.
  if (isError || !annonce) return <AnnonceIndisponible error={error} onRetry={refetch} />;

  const blocage = raisonBlocageAchat(annonce, user, peutAcheter);
  const estMomo = method !== 'cod';
  const prix = Number(annonce.prix) || 0;
  // Les frais s'appliquent à toute commande ; la réduction d'un code promo n'est connue qu'à la création.
  const frais = parametres ? Number(parametres.frais_livraison_fcfa) || 0 : null;
  const total = prix + (frais ?? 0);
  const delaiPaiement = parametres?.delai_paiement_minutes ?? 15;
  const delaiVendeur = parametres?.delai_reponse_vendeur_heures ?? 24;

  const validerRemise = handleSubmit((values) => {
    saveAdresse(values);
    setAdresse(values);
    if (!numero) setNumero(values.telephone_contact);
    setStep(2);
  });

  const validerPaiement = () => {
    if (estMomo) {
      const r = numeroPaiementSchema.safeParse(numero);
      if (!r.success) { setNumeroErreur(r.error.issues[0].message); return; }
      setNumero(r.data);
    }
    setNumeroErreur('');
    setStep(3);
  };

  const appliquerPromo = (e) => {
    e.preventDefault();
    const code = promoInput.trim().toUpperCase();
    setPromo(code);
    savePromo(code);
  };

  const confirmer = async () => {
    if (!adresse) { setStep(1); return; }
    setErreur('');
    setEnvoi(true);
    let commande;
    try {
      commande = await creerCommande.mutateAsync({
        annonce_id: annonce.id,
        mode_paiement: estMomo ? MODE_PAIEMENT_MOMO : MODE_PAIEMENT_COD,
        ...(estMomo ? { operateur: method } : {}),
        mode_remise: adresse.mode_remise,
        ville: adresse.ville,
        quartier: adresse.quartier,
        repere: adresse.repere,
        telephone_contact: `+237${adresse.telephone_contact}`,
        ...(promo ? { code_promo: promo } : {}),
      });
    } catch (e) {
      setEnvoi(false);
      const champ = fieldError(e, 'code_promo') || fieldError(e, 'telephone_contact') || fieldError(e, 'repere');
      setErreur(MESSAGES_REFUS[apiCode(e)] || champ || apiMessage(e, 'La commande n’a pas pu être créée.'));
      return;
    }
    savePromo('');

    if (!estMomo) {
      navigate(`/commandes/${commande.id}?confirmation=1`, { replace: true });
      return;
    }
    // Mobile Money : la commande existe ; on envoie l'invite USSD puis on suit le statut.
    // Si l'envoi échoue, l'écran d'attente permet de relancer jusqu'à expiration.
    try {
      await payerCommande({ id: commande.id, telephone: `+237${numero}`, operateur: method });
      navigate(`/commandes/${commande.id}/paiement`, { replace: true });
    } catch (e) {
      navigate(`/commandes/${commande.id}/paiement`, { replace: true, state: { erreurEnvoi: apiMessage(e) } });
    }
  };

  const canConfirm = Boolean(adresse) && step === 3 && !envoi && !blocage;
  const libelleBouton = estMomo
    ? `Payer ${formatFcfa(total)} avec ${method === 'mtn' ? 'MoMo' : 'Orange Money'}`
    : `Confirmer la commande · ${formatFcfa(total)}`;

  return (
    <div className="tn">
      <header className="tn-header">
        <div className="tn-header__in">
          <Link to="/" aria-label="ALIMMA — accueil"><Logo /></Link>
          <ol className="stepper" aria-label="Étapes de la commande">
            {STEPS.map((label, i) => {
              const n = i + 1;
              const state = n < step ? 'done' : n === step ? 'current' : 'todo';
              return (
                <li key={label} data-state={state} aria-current={state === 'current' ? 'step' : undefined}>
                  <span className="stepper__dot">{state === 'done' ? <Icon name="check" /> : n}</span>
                  <span className="tn-step-label">{label}</span>
                </li>
              );
            })}
          </ol>
          <span className="tn-secure"><Icon name="lock" filled size={18} /> <span>Paiement sécurisé</span></span>
        </div>
      </header>

      <main className="tn-main">
        <div className="tn-col">
          <Link to={`/annonces/${annonce.id}`} className="tn-back"><Icon name="arrow_back" size={18} /> Retour à l’annonce</Link>
          <h1 className="tn-title">Finaliser ma commande</h1>

          {blocage && (
            <div className="tn-alert" role="alert"><Icon name="block" size={20} /><span>{blocage}</span></div>
          )}
          {erreur && (
            <div className="tn-alert" role="alert"><Icon name="error" size={20} /><span>{erreur}</span></div>
          )}

          {/* ───── 1. Remise ───── */}
          {step === 1 ? (
            <section className="tn-card tn-card--active" aria-labelledby="tn-h1">
              <h2 id="tn-h1" className="tn-card__title"><span className="tn-num">1</span> Comment récupérer l’article ?</h2>
              <form onSubmit={validerRemise} noValidate className="tn-form">
                <div className="tn-methods tn-methods--2" role="radiogroup" aria-label="Mode de remise">
                  {Object.entries(MODE_REMISE).map(([id, m]) => (
                    <button
                      key={id}
                      type="button"
                      role="radio"
                      aria-checked={modeRemise === id}
                      className={`tn-method${modeRemise === id ? ' is-selected' : ''}`}
                      onClick={() => setValue('mode_remise', id)}
                    >
                      <span className="tn-method__logo tn-method__logo--cash"><Icon name={m.icon} /></span>
                      <span className="tn-radio" aria-hidden="true" />
                      <strong>{m.label}</strong>
                      <small>{id === 'main_propre' ? 'Rendez-vous avec le vendeur' : 'Le vendeur vous livre'}</small>
                    </button>
                  ))}
                </div>
                <Input label="Nom de la personne qui réceptionne" autoComplete="name" error={errors.nom_complet?.message} {...register('nom_complet')} />
                <Input label="Téléphone de contact" type="tel" inputMode="tel" autoComplete="tel-national" prefixText="+237" placeholder="670 12 34 56" error={errors.telephone_contact?.message} {...register('telephone_contact')} />
                <div className="tn-row">
                  <Input label="Ville" error={errors.ville?.message} {...register('ville')} />
                  <Input label="Quartier" placeholder="Ex. Bonamoussadi" error={errors.quartier?.message} {...register('quartier')} />
                </div>
                <Input
                  label={modeRemise === 'main_propre' ? 'Lieu de rendez-vous (repère)' : 'Repère pour la livraison'}
                  placeholder="Carrefour Kotto, derrière la pharmacie, portail bleu"
                  error={errors.repere?.message}
                  {...register('repere')}
                />
                <div className="tn-actions">
                  <Button type="submit" size="lg">Continuer vers le paiement <Icon name="arrow_forward" size={20} /></Button>
                </div>
              </form>
            </section>
          ) : (
            <section className="tn-card tn-done" aria-label="Remise">
              <span className="tn-check"><Icon name="check" size={18} /></span>
              <div className="tn-done__body">
                <h2 className="tn-card__title">1. Remise</h2>
                <p>{adresse?.nom_complet} · +237 {adresse?.telephone_contact}</p>
                <p>{adresse?.repere} · {adresse?.quartier}, {adresse?.ville}</p>
                <p className="tn-eta"><Icon name={MODE_REMISE[adresse?.mode_remise]?.icon ?? 'handshake'} size={16} /> {MODE_REMISE[adresse?.mode_remise]?.label} · acceptation du vendeur sous {delaiVendeur} h</p>
              </div>
              <button type="button" className="tn-link" onClick={() => setStep(1)}>Modifier</button>
            </section>
          )}

          {/* ───── 2. Paiement ───── */}
          {step === 2 && (
            <section className="tn-card tn-card--active" aria-labelledby="tn-h2">
              <h2 id="tn-h2" className="tn-card__title"><span className="tn-num">2</span> Comment voulez-vous payer ?</h2>
              <div className="tn-methods" role="radiogroup" aria-label="Mode de paiement">
                {METHODS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    role="radio"
                    aria-checked={method === m.id}
                    className={`tn-method${method === m.id ? ' is-selected' : ''}`}
                    onClick={() => setMethod(m.id)}
                  >
                    <span className={`tn-method__logo tn-method__logo--${m.tone}`}>{m.badge}</span>
                    <span className="tn-radio" aria-hidden="true" />
                    <strong>{m.label}</strong>
                    <small>{m.hint}</small>
                  </button>
                ))}
              </div>
              {estMomo ? (
                <div className="tn-form tn-form--top">
                  <Input
                    label={`Numéro ${method === 'mtn' ? 'MTN' : 'Orange'} à débiter`}
                    type="tel" inputMode="tel" prefixText="+237" placeholder="677 45 12 89"
                    hint="Vous recevrez une demande de validation sur ce téléphone."
                    value={numero}
                    onChange={(e) => setNumero(e.target.value)}
                    error={numeroErreur}
                  />
                </div>
              ) : (
                <div className="tn-note tn-note--cash">
                  <Icon name="payments" size={22} />
                  <p>Préparez <strong>{formatFcfa(total)} en espèces</strong>, de préférence l’appoint. Vous payez à la remise, après avoir vérifié l’article.</p>
                </div>
              )}
              <div className="tn-actions">
                <Button size="lg" onClick={validerPaiement}>Continuer vers le récapitulatif <Icon name="arrow_forward" size={20} /></Button>
              </div>
            </section>
          )}
          {step === 3 && (
            <section className="tn-card tn-done" aria-label="Paiement">
              <span className="tn-check"><Icon name="check" size={18} /></span>
              <div className="tn-done__body">
                <h2 className="tn-card__title">2. Paiement</h2>
                <p>{METHOD_LABEL[method]}{estMomo && ` · +237 ${numero}`}</p>
              </div>
              <button type="button" className="tn-link" onClick={() => setStep(2)}>Modifier</button>
            </section>
          )}

          {/* ───── 3. Récapitulatif ───── */}
          {step === 3 ? (
            <section className="tn-card tn-card--active" aria-labelledby="tn-h3">
              <h2 id="tn-h3" className="tn-card__title"><span className="tn-num">3</span> Récapitulatif et paiement</h2>
              <ul className="tn-lines">
                <li>
                  <img src={fixImageUrl(annonce.images?.[0]) || 'https://placehold.co/64x64?text=A'} alt="" />
                  <div>
                    <strong>{annonce.titre}</strong>
                    <small>Vendu par {annonce.vendeur?.nom || annonce.vendeur_nom || 'un vendeur ALIMMA'} · objet unique, achat direct</small>
                  </div>
                  <span>{formatFcfa(prix)}</span>
                </li>
              </ul>
              {estMomo && (
                <p className="tn-note tn-note--info"><Icon name="smartphone" size={20} /> <span>Après confirmation, validez la demande sur votre téléphone avec votre code secret. Vous avez {delaiPaiement} minutes.</span></p>
              )}
              <p className="tn-fine">En confirmant, vous acceptez les <LienLegal page="cgu" nouvelOnglet>conditions générales</LienLegal>.</p>
            </section>
          ) : (
            <section className="tn-card tn-card--idle" aria-label="Récapitulatif">
              <h2 className="tn-card__title tn-muted"><span className="tn-num tn-num--idle">3</span> Récapitulatif et paiement</h2>
            </section>
          )}
        </div>

        {/* ───── Colonne droite : Votre commande ───── */}
        <aside className="tn-aside" aria-label="Votre commande">
          <div className="tn-card tn-sum">
            <h2 className="tn-card__title">Votre commande</h2>
            <div className="tn-sum__item">
              <img src={fixImageUrl(annonce.images?.[0]) || 'https://placehold.co/80x80?text=A'} alt="" />
              <div>
                <strong>{annonce.titre}</strong>
                <small>{annonce.vendeur?.nom || annonce.vendeur_nom}{annonce.quartier ? ` · ${annonce.quartier}` : ''}</small>
                <small>Objet unique · achat direct</small>
              </div>
            </div>

            <form className="tn-promo" onSubmit={appliquerPromo}>
              <label htmlFor="tn-promo">Code promo</label>
              <div>
                <span className="tn-promo__field">
                  <Icon name="local_offer" size={18} />
                  <input id="tn-promo" value={promoInput} onChange={(e) => setPromoInput(e.target.value)} placeholder="EX. : ALIMMA5" autoCapitalize="characters" />
                </span>
                <button type="submit" className="tn-btn-outline">OK</button>
              </div>
              {promo && <p className="tn-promo__ok"><Icon name="check_circle" size={16} filled /> Code « {promo} » transmis : la réduction est vérifiée à la confirmation.</p>}
            </form>

            <dl className="tn-totals">
              <div><dt>Article</dt><dd>{formatFcfa(prix)}</dd></div>
              <div><dt>{MODE_REMISE[adresse?.mode_remise ?? modeRemise]?.label ?? 'Remise'} · {adresse?.ville || 'Douala'}</dt><dd>{frais == null ? '…' : frais === 0 ? 'Offerte' : formatFcfa(frais)}</dd></div>
              <div className="tn-totals__total"><dt>Total</dt><dd>{formatFcfa(total)}</dd></div>
            </dl>

            <Button variant="purchase" size="lg" fullWidth disabled={!canConfirm} loading={envoi} onClick={confirmer}>
              <Icon name="lock" size={20} /> {libelleBouton}
            </Button>
            <p className="tn-fine tn-fine--center">
              {step < 3 ? 'Complétez les étapes pour confirmer.' : estMomo ? 'Validez sur votre téléphone : l’argent reste bloqué jusqu’à la remise.' : 'Vous payez en espèces à la remise.'}
            </p>
          </div>

          <div className="tn-note tn-note--trust">
            <Icon name="verified_user" filled size={22} />
            <div>
              <strong>Paiement protégé ALIMMA</strong>
              <p>Votre argent reste bloqué jusqu’à la remise. Un souci ? Ouvrez un litige sous 72 h depuis votre commande.</p>
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
}
