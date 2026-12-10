// src/pages/admin/Signalements.jsx — File des signalements (B5, p. 70-72).
// API : GET /v1/moderation/signalements?statut=ouverts|traites&type=,
//       POST /v1/moderation/signalements/{id}/traiter {action, motif}.
// Actions : masquer (annonce retirée ou avis masqué), suspendre (compte visé),
// classer (sans suite). Accès : modérateur et administrateur.
import { useState } from "react";
import { Link } from "react-router-dom";
import { Badge, Button, EmptyState, Panel, useToast } from "../../components/ui";
import { DataState, PageHeader, SegmentedControl } from "../../components/admin";
import { useFileSignalements, useTraiterSignalement } from "../../hooks/useSocial";
import { apiMessage, fieldError } from "../../utils/apiErrors";

const STATUTS = [{ id: "ouverts", label: "À traiter" }, { id: "traites", label: "Traités" }];
const TYPES = [{ id: "", label: "Tous" }, { id: "annonce", label: "Annonces" }, { id: "utilisateur", label: "Comptes" }, { id: "avis", label: "Avis" }];
const LIBELLE_TYPE = { annonce: "Annonce", utilisateur: "Compte", avis: "Avis" };
const ACTIONS = [
  { id: "masquer", label: "Masquer", variant: "danger" },
  { id: "suspendre", label: "Suspendre le compte", variant: "secondary" },
  { id: "classer", label: "Classer sans suite", variant: "tertiary" },
];
const date = (d) => (d ? new Date(d).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" }) : "—");

/** Lien vers la cible quand elle a une page publique. */
const lienCible = (s) => (s.type === "annonce" ? `/annonces/${s.cible_id}` : s.type === "utilisateur" ? `/vendeurs/${s.cible_id}` : null);

export default function Signalements() {
  const [statut, setStatut] = useState("ouverts");
  const [type, setType] = useState("");
  const { data, isPending, isError, refetch, isFetching } = useFileSignalements({ statut, type });
  const liste = Array.isArray(data) ? data : data?.results ?? [];

  return (
    <>
      <PageHeader title="Signalements" subtitle="Annonces, comptes et avis signalés par la communauté. Chaque action est enregistrée." />
      <div className="sg-filtres">
        <SegmentedControl options={STATUTS} value={statut} onChange={setStatut} label="Statut" />
        <SegmentedControl options={TYPES} value={type} onChange={setType} label="Type" />
      </div>
      <DataState isPending={isPending} isError={isError} hasData={Boolean(data)} onRetry={refetch} retrying={isFetching}
        errorMessage="Impossible de charger les signalements."
        isEmpty={liste.length === 0}
        empty={<Panel anchor><EmptyState icon="task_alt" title="Rien à signaler">Aucun signalement dans cette vue.</EmptyState></Panel>}>
        <ul className="sg-list">{liste.map((s) => <Signalement key={s.id} s={s} />)}</ul>
      </DataState>
    </>
  );
}

function Signalement({ s }) {
  const toast = useToast();
  const traiter = useTraiterSignalement();
  const [action, setAction] = useState(null);
  const [motif, setMotif] = useState("");
  const [erreur, setErreur] = useState("");
  const lien = lienCible(s);
  const ouvert = s.statut === "ouvert" || s.statut === "en_cours";

  const valider = (e) => {
    e.preventDefault();
    if (motif.trim().length < 3) { setErreur("Motif obligatoire (3 caractères au moins)."); return; }
    traiter.mutate({ id: s.id, action, motif: motif.trim() }, {
      onSuccess: () => toast.success("Signalement traité."),
      onError: (er) => setErreur(fieldError(er, "motif") || fieldError(er, "action") || apiMessage(er, "Action impossible.")),
    });
  };

  return (
    <li className="panel sg-item">
      <div className="sg-head">
        <Badge tone="info">{LIBELLE_TYPE[s.type] ?? s.type} n° {s.cible_id}</Badge>
        <strong>{s.motif}</strong>
        <small className="adm-muted">{date(s.created_at)}</small>
        {!ouvert && <Badge tone={s.statut === "traite" ? "success" : "neutral"}>{s.statut === "traite" ? "Traité" : "Classé"}</Badge>}
      </div>
      {s.description && <p className="lt-texte">{s.description}</p>}
      {lien && <Link to={lien} target="_blank" className="ui-link">Voir la cible</Link>}
      {ouvert && !action && (
        <div className="sg-actions">
          {ACTIONS.filter((a) => !(a.id === "masquer" && s.type === "utilisateur")).map((a) => (
            <Button key={a.id} size="sm" variant={a.variant} onClick={() => setAction(a.id)}>{a.label}</Button>
          ))}
        </div>
      )}
      {ouvert && action && (
        <form className="cd-motif" onSubmit={valider}>
          <label htmlFor={`sg-${s.id}`}>Motif de l’action « {ACTIONS.find((a) => a.id === action)?.label} »</label>
          <textarea id={`sg-${s.id}`} rows={2} maxLength={1000} value={motif} onChange={(e) => setMotif(e.target.value)} />
          {erreur && <p className="arb-err" role="alert">{erreur}</p>}
          <div>
            <Button type="submit" size="sm" loading={traiter.isPending}>Confirmer</Button>
            <Button type="button" size="sm" variant="tertiary" onClick={() => { setAction(null); setErreur(""); }}>Retour</Button>
          </div>
        </form>
      )}
    </li>
  );
}
