// src/pages/admin/Litiges.jsx — Arbitrage des litiges (D-119, p. 90).
// Trois colonnes : file des litiges, dossier (signalement, réponse, photos),
// décision (vendeur, acheteur ou partiel avec montant, et motif).
// API : GET /v1/moderation/litiges?statut=ouverts|resolus,
//       POST /v1/moderation/litiges/{id}/decision. Accès : modérateur et administrateur.
import { useState } from "react";
import { Button, EmptyState, Icon, Panel, StatusBadge, useToast } from "../../components/ui";
import { DataState, PageHeader, SegmentedControl } from "../../components/admin";
import { useFileLitiges, useTrancherLitige } from "../../hooks/useLitiges";
import { useCommande } from "../../hooks/useCommandes";
import { MOTIF_LITIGE } from "../../config/statuts";
import { formatFcfa, numeroCommande, numeroLitige } from "../../utils/checkout";
import { apiMessage, fieldError } from "../../utils/apiErrors";
import { fixImageUrl } from "../../utils/image";

const FILTRES = [{ id: "ouverts", label: "À arbitrer" }, { id: "resolus", label: "Résolus" }];
const ISSUES = [
  { id: "acheteur", label: "Rembourser l’acheteur", hint: "Remboursement intégral", icon: "undo" },
  { id: "vendeur", label: "Donner raison au vendeur", hint: "Le vendeur est payé", icon: "storefront" },
  { id: "partiel", label: "Remboursement partiel", hint: "Montant à fixer", icon: "percent" },
];
const date = (d) => (d ? new Date(d).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" }) : "—");

export default function Litiges() {
  const [statut, setStatut] = useState("ouverts");
  const [choisiId, setChoisiId] = useState(null);
  const { data, isPending, isError, refetch, isFetching } = useFileLitiges(statut);
  const litiges = Array.isArray(data) ? data : data?.results ?? [];
  const choisi = litiges.find((l) => l.id === choisiId) ?? litiges[0] ?? null;

  return (
    <>
      <PageHeader title="Arbitrage des litiges" subtitle="L’argent reste bloqué jusqu’à votre décision. Chaque décision est définitive et notifiée aux deux parties." />
      <SegmentedControl options={FILTRES} value={statut} onChange={(v) => { setStatut(v); setChoisiId(null); }} label="Filtrer les litiges" />

      <DataState isPending={isPending} isError={isError} hasData={Boolean(data)} onRetry={refetch} retrying={isFetching}
        errorMessage="Impossible de charger les litiges. Vérifiez vos droits d’accès."
        isEmpty={litiges.length === 0}
        empty={<Panel anchor><EmptyState icon="task_alt" title="Aucun litige">{statut === "ouverts" ? "Rien à arbitrer pour le moment." : "Aucun litige résolu."}</EmptyState></Panel>}>
        <div className="arb">
          <ul className="arb-list" aria-label="File des litiges">
            {litiges.map((l) => (
              <li key={l.id}>
                <button type="button" className={`arb-item${choisi?.id === l.id ? " is-active" : ""}`} onClick={() => setChoisiId(l.id)} aria-current={choisi?.id === l.id || undefined}>
                  <strong>{numeroLitige(l)}</strong>
                  <span>{MOTIF_LITIGE[l.motif]?.label ?? l.motif}</span>
                  <small>{date(l.created_at)}</small>
                  <StatusBadge type="litige" statut={l.statut} />
                </button>
              </li>
            ))}
          </ul>
          {choisi && <Dossier key={choisi.id} litige={choisi} />}
        </div>
      </DataState>
    </>
  );
}

/** Dossier et formulaire de décision d'un litige. */
function Dossier({ litige: l }) {
  const toast = useToast();
  const { data: c } = useCommande(l.commande_id);
  const trancher = useTrancherLitige();
  const [issue, setIssue] = useState("");
  const [montant, setMontant] = useState("");
  const [motif, setMotif] = useState("");
  const [erreurs, setErreurs] = useState({});
  const resolu = l.statut?.startsWith("resolu");
  const pieces = Array.isArray(l.pieces) ? l.pieces : [];

  const decider = (e) => {
    e.preventDefault();
    const err = {};
    if (!issue) err.issue = "Choisissez une issue.";
    if (issue === "partiel" && !(Number(montant) > 0)) err.montant_rembourse = "Indiquez le montant remboursé.";
    if (motif.trim().length < 5) err.motif = "Motivez la décision (5 caractères au moins).";
    setErreurs(err);
    if (Object.keys(err).length) return;
    trancher.mutate({ id: l.id, issue, motif: motif.trim(), ...(issue === "partiel" ? { montant_rembourse: Number(montant) } : {}) }, {
      onSuccess: () => toast.success("Décision enregistrée et notifiée."),
      onError: (er) => {
        setErreurs({ montant_rembourse: fieldError(er, "montant_rembourse"), motif: fieldError(er, "motif") });
        if (!fieldError(er, "montant_rembourse") && !fieldError(er, "motif")) toast.error(apiMessage(er, "Décision impossible."));
      },
    });
  };

  return (
    <>
      <section className="arb-dossier panel" aria-label="Dossier">
        <header>
          <h2 className="t-h3">{numeroLitige(l)} · {MOTIF_LITIGE[l.motif]?.label ?? l.motif}</h2>
          <p className="adm-muted">
            Commande {c ? numeroCommande(c) : `n° ${l.commande_id}`}{c ? ` · ${formatFcfa(c.montant_total)} · ${c.mode_paiement === "cod" ? "espèces" : "Mobile Money"}` : ""}
          </p>
        </header>
        <h3>Acheteur</h3>
        <p className="lt-texte">{l.description}</p>
        <h3>Vendeur</h3>
        {l.reponse_vendeur ? <p className="lt-texte">{l.reponse_vendeur}</p> : <p className="adm-muted">Pas de réponse (délai : {date(l.date_limite_reponse)}).</p>}
        {pieces.length > 0 && (
          <>
            <h3>Photos</h3>
            <div className="lt-photos">
              {pieces.map((p) => (
                <figure key={p.url}>
                  <a href={fixImageUrl(p.url)} target="_blank" rel="noreferrer"><img src={fixImageUrl(p.url)} alt={`Photo de l’${p.auteur}`} /></a>
                  <figcaption>{p.auteur}</figcaption>
                </figure>
              ))}
            </div>
          </>
        )}
      </section>

      <section className="arb-decision panel" aria-label="Décision">
        <h2 className="t-h3">Décision</h2>
        {resolu ? (
          <>
            <StatusBadge type="litige" statut={l.statut} />
            {l.montant_rembourse != null && <p><Icon name="undo" size={18} /> {formatFcfa(l.montant_rembourse)} remboursés</p>}
            <p className="lt-texte">{l.decision_motif}</p>
            <small className="adm-muted">{date(l.resolu_at)}</small>
          </>
        ) : (
          <form className="arb-form" onSubmit={decider} noValidate>
            <div role="radiogroup" aria-label="Issue du litige" className="arb-issues">
              {ISSUES.map((i) => (
                <button key={i.id} type="button" role="radio" aria-checked={issue === i.id} className={`tn-method${issue === i.id ? " is-selected" : ""}`} onClick={() => setIssue(i.id)}>
                  <Icon name={i.icon} /><strong>{i.label}</strong><small>{i.hint}</small>
                </button>
              ))}
            </div>
            {erreurs.issue && <p className="arb-err" role="alert">{erreurs.issue}</p>}
            {issue === "partiel" && (
              <label className="arb-field">
                Montant remboursé (FCFA)
                <input type="number" min="1" inputMode="numeric" value={montant} onChange={(e) => setMontant(e.target.value)} />
                {erreurs.montant_rembourse && <span className="arb-err">{erreurs.montant_rembourse}</span>}
              </label>
            )}
            <label className="arb-field">
              Motif (visible par les deux parties)
              <textarea rows={4} maxLength={1000} value={motif} onChange={(e) => setMotif(e.target.value)} />
              {erreurs.motif && <span className="arb-err">{erreurs.motif}</span>}
            </label>
            <Button type="submit" loading={trancher.isPending} fullWidth>Rendre la décision</Button>
          </form>
        )}
      </section>
    </>
  );
}
