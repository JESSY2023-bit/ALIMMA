// src/pages/Reversements.jsx — Reversements du vendeur et compte Mobile Money (D-121, p. 95).
// L'argent d'une vente est versé quand la commande est « terminee » (réception
// confirmée, ou 72 h sans litige). Le compte de reversement se crée ou se
// modifie avec un code SMS ; après une modification, les versements attendent
// un délai de sécurité (champ reversements_autorises_a_partir_de).
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useCompteReversement, useDemanderCodeCompte, useEnregistrerCompte, useReversements } from '../hooks/useVendeur';
import { Button, Icon, Input, StatusBadge, useToast } from '../components/ui';
import { OPERATEURS } from '../config/statuts';
import { formatFcfa, numeroCommande } from '../utils/checkout';
import { apiMessage, fieldError } from '../utils/apiErrors';
import CodeDemo from '../components/auth/CodeDemo';

const date = (d) => (d ? new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');

export default function Reversements() {
  const [page, setPage] = useState(1);
  const { data, isLoading } = useReversements(page);
  const lignes = data?.results ?? [];
  const totalVerse = lignes.filter((r) => r.statut === 'effectue').reduce((s, r) => s + Number(r.montant), 0);
  const enAttente = lignes.filter((r) => r.statut !== 'effectue').reduce((s, r) => s + Number(r.montant), 0);

  return (
    <div className="site-wrap page rv">
      <p className="t-petit mes-commandes__breadcrumb"><Link to="/mes-ventes">Mes ventes</Link> &gt; <span>Reversements</span></p>
      <h1 className="t-h1">Mes reversements</h1>

      <div className="rv-kpis">
        <div className="panel rv-kpi"><small>Versé (cette page)</small><strong>{formatFcfa(totalVerse)}</strong></div>
        <div className="panel rv-kpi"><small>En attente</small><strong>{formatFcfa(enAttente)}</strong></div>
        <div className="panel rv-kpi"><small>Versements</small><strong>{data?.count ?? 0}</strong></div>
      </div>

      <div className="rv-layout">
        <section className="panel rv-table" aria-label="Relevé des reversements">
          <h2 className="tn-card__title">Relevé</h2>
          {isLoading ? <p className="muted">Chargement…</p> : lignes.length === 0 ? (
            <p className="muted">Aucun reversement pour l’instant. Ils apparaissent quand une vente est terminée.</p>
          ) : (
            <table>
              <thead><tr><th>Date</th><th>Commande</th><th>Montant</th><th>Vers</th><th>Statut</th></tr></thead>
              <tbody>
                {lignes.map((r) => (
                  <tr key={r.reference}>
                    <td>{date(r.traite_at || r.created_at)}</td>
                    <td><Link to={`/commandes/${r.commande_id}`}>{numeroCommande({ id: r.commande_id, created_at: r.created_at })}</Link></td>
                    <td><strong>{formatFcfa(r.montant)}</strong></td>
                    <td>{r.numero_masque ? `${OPERATEURS[r.operateur]?.court ?? ''} ${r.numero_masque}` : '—'}</td>
                    <td><StatusBadge type="reversement" statut={r.statut} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {(data?.previous || data?.next) && (
            <div className="rv-pages">
              <Button size="sm" variant="secondary" disabled={!data?.previous} onClick={() => setPage((p) => p - 1)}>Précédent</Button>
              <Button size="sm" variant="secondary" disabled={!data?.next} onClick={() => setPage((p) => p + 1)}>Suivant</Button>
            </div>
          )}
        </section>

        <CompteReversement />
      </div>
    </div>
  );
}

/** Compte de reversement : affichage masqué, puis formulaire avec code SMS. */
function CompteReversement() {
  const toast = useToast();
  const { data: compte, isLoading } = useCompteReversement();
  const demander = useDemanderCodeCompte();
  const enregistrer = useEnregistrerCompte();
  const [edition, setEdition] = useState(false);
  const [codeEnvoye, setCodeEnvoye] = useState(false);
  const [f, setF] = useState({ operateur: 'mtn', numero: '', nom_titulaire: '', code: '' });
  const [erreurs, setErreurs] = useState({});
  const maj = (k) => (e) => setF((v) => ({ ...v, [k]: e.target.value }));

  const envoyerCode = () => demander.mutate(undefined, {
    onSuccess: () => { setCodeEnvoye(true); toast.success('Code envoyé par SMS au numéro de votre compte.'); },
    onError: (e) => toast.error(apiMessage(e)),
  });

  const valider = (e) => {
    e.preventDefault();
    const numero = f.numero.replace(/\D/g, '').replace(/^237/, '');
    enregistrer.mutate({ ...f, numero: `+237${numero}` }, {
      onSuccess: () => { setEdition(false); setCodeEnvoye(false); setErreurs({}); toast.success('Compte de reversement enregistré.'); },
      onError: (err) => {
        setErreurs({ numero: fieldError(err, 'numero'), nom_titulaire: fieldError(err, 'nom_titulaire'), code: fieldError(err, 'code') });
        if (!fieldError(err, 'numero') && !fieldError(err, 'code') && !fieldError(err, 'nom_titulaire')) toast.error(apiMessage(err));
      },
    });
  };

  const delai = compte?.reversements_autorises_a_partir_de && new Date(compte.reversements_autorises_a_partir_de) > new Date();

  return (
    <aside className="panel rv-compte" aria-label="Compte de reversement">
      <h2 className="tn-card__title">Compte de reversement</h2>
      {isLoading ? <p className="muted">Chargement…</p> : !edition && compte ? (
        <>
          <p className="rv-numero"><Icon name="smartphone" /> <span><strong>{OPERATEURS[compte.operateur]?.label}</strong><br />{compte.numero_masque} · {compte.nom_titulaire}</span></p>
          {delai && <p className="tn-note tn-note--info"><Icon name="schedule" size={18} /> <span>Sécurité : versements possibles à partir du {new Date(compte.reversements_autorises_a_partir_de).toLocaleString('fr-FR')}.</span></p>}
          <Button variant="secondary" onClick={() => setEdition(true)}>Modifier</Button>
        </>
      ) : !edition ? (
        <>
          <p className="muted">Aucun compte : ajoutez le numéro Mobile Money qui recevra vos ventes.</p>
          <Button onClick={() => setEdition(true)}>Ajouter un compte</Button>
        </>
      ) : (
        <form className="tn-form" onSubmit={valider} noValidate>
          <div className="py-ops" role="radiogroup" aria-label="Opérateur">
            {Object.entries(OPERATEURS).map(([cle, o]) => (
              <button key={cle} type="button" role="radio" aria-checked={f.operateur === cle} className={`py-op${f.operateur === cle ? ' is-selected' : ''}`} onClick={() => setF((v) => ({ ...v, operateur: cle }))}>{o.court}</button>
            ))}
          </div>
          <Input label="Numéro Mobile Money" type="tel" inputMode="tel" prefixText="+237" value={f.numero} onChange={maj('numero')} error={erreurs.numero} />
          <Input label="Nom du titulaire" value={f.nom_titulaire} onChange={maj('nom_titulaire')} error={erreurs.nom_titulaire} />
          {codeEnvoye ? (
            <>
            <CodeDemo />
            <Input label="Code reçu par SMS" inputMode="numeric" autoComplete="one-time-code" value={f.code} onChange={maj('code')} error={erreurs.code} />
            </>
          ) : (
            <Button type="button" variant="secondary" loading={demander.isPending} onClick={envoyerCode}>Recevoir le code de confirmation</Button>
          )}
          <div className="rv-pages">
            <Button type="submit" disabled={!codeEnvoye} loading={enregistrer.isPending}>Enregistrer</Button>
            <Button type="button" variant="tertiary" onClick={() => setEdition(false)}>Annuler</Button>
          </div>
        </form>
      )}
    </aside>
  );
}
