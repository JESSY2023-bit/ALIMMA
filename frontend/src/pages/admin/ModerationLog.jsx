// src/pages/admin/ModerationLog.jsx — Journal de modération et d'administration (D-025), lecture seule.
// Branché sur GET /v1/admin/journal (D2) ; un modérateur choisi → GET /v1/admin/moderateurs/{id}/journal.
// Filtres : compte, période (du/au inclus), action exacte. 20 entrées par page côté API.
import { useState } from "react";
import { Avatar, Button, EmptyState, Icon, Input, Pagination, Panel, Select } from "../../components/ui";
import { DataState, PageHeader } from "../../components/admin";
import { useModerationLog, useModerators } from "../../hooks/useAdmin";
import { ACTION_META, PAGE_SIZES, actionMeta } from "../../config/admin";
import { fmtDateTime, plusDays, toInputDate } from "../../utils/adminUtils";
import { formatNumber } from "../../utils/format";

// Par défaut : les 30 derniers jours, toutes actions, tous les comptes.
const filtresParDefaut = () => ({ moderator: "", from: plusDays(-29), to: toInputDate(), action: "", page: 1 });

// Libellé de la cible : « Annonce n° 2 », « Utilisateur n° 7 »… (un paramètre n'a pas de numéro).
const CIBLES = { annonce: "Annonce", utilisateur: "Compte", avis: "Avis", litige: "Litige", parametre: "Paramètre", commande: "Commande" };
const cible = (e) => {
  const type = CIBLES[e.cible_type] ?? e.cible_type ?? "—";
  return e.cible_id ? `${type} n° ${e.cible_id}` : type;
};

export default function ModerationLog() {
  const [initial] = useState(filtresParDefaut);
  const [filtres, setFiltres] = useState(initial);
  // Tout changement de filtre revient à la page 1 ; la date de début reste avant la date de fin.
  const maj = (patch) => setFiltres((f) => {
    const n = { ...f, ...patch, page: patch.page ?? 1 };
    if (n.from && n.to && n.from > n.to) { if ("from" in patch) n.to = n.from; else n.from = n.to; }
    return n;
  });
  const reinitialiser = () => setFiltres(initial);
  const parDefaut = ["moderator", "from", "to", "action"].every((k) => filtres[k] === initial[k]);

  const { data, isPending, isError, refetch, isFetching } = useModerationLog(filtres);
  const { data: comptes = [] } = useModerators();
  const lignes = data?.results ?? [];
  const total = data?.count ?? 0;
  const nbPages = Math.max(1, Math.ceil(total / PAGE_SIZES.log));
  const premier = (filtres.page - 1) * PAGE_SIZES.log + 1;
  const dernier = Math.min(filtres.page * PAGE_SIZES.log, total);

  const optionsComptes = [{ value: "", label: "Tous les comptes" }, ...comptes.map((m) => ({ value: String(m.id), label: `${m.nom}${m.role === "administrateur" ? " (admin)" : ""}${m.actif ? "" : " (inactif)"}` }))];
  const optionsActions = [{ value: "", label: "Toutes les actions" }, ...Object.entries(ACTION_META).map(([value, m]) => ({ value, label: m.label }))];

  return (
    <>
      <PageHeader
        title="Journal de modération"
        subtitle={isPending ? "Chargement…" : `${formatNumber(total)} action${total > 1 ? "s" : ""} sur la période. Le journal est en lecture seule : les entrées ne peuvent être ni modifiées ni supprimées.`}
      />

      <Panel className="adm-card adm-filters">
        <div className="adm-logfilters">
          <Select label="Compte" options={optionsComptes} value={filtres.moderator} onChange={(e) => maj({ moderator: e.target.value })} />
          <div>
            <span className="ui-label" id="log-period">Période</span>
            <div className="adm-daterange" role="group" aria-labelledby="log-period">
              <Input type="date" aria-label="Du" value={filtres.from} max={filtres.to || undefined} onChange={(e) => maj({ from: e.target.value })} />
              <span aria-hidden="true">→</span>
              <Input type="date" aria-label="Au" value={filtres.to} min={filtres.from || undefined} onChange={(e) => maj({ to: e.target.value })} />
            </div>
          </div>
          <Select label="Action" options={optionsActions} value={filtres.action} onChange={(e) => maj({ action: e.target.value })} />
          <div className="adm-logfilters__actions">
            <Button variant="tertiary" leadingIcon="restart_alt" className="adm-logfilters__reset" onClick={reinitialiser} disabled={parDefaut}>Réinitialiser</Button>
          </div>
        </div>
      </Panel>

      <DataState isPending={isPending} isError={isError} hasData={Boolean(data)} onRetry={refetch} retrying={isFetching}
        errorMessage="Impossible de charger le journal. Réessayez dans quelques instants."
        isEmpty={lignes.length === 0}
        empty={<Panel anchor><EmptyState icon="history" title="Aucune action sur cette période" action={<Button variant="secondary" onClick={reinitialiser}>Réinitialiser les filtres</Button>}>Modifiez les dates, le compte ou l’action pour élargir la recherche.</EmptyState></Panel>}>
        <div aria-busy={isFetching || undefined} className="adm-stack">
          <TableJournal lignes={lignes} />
          <CartesJournal lignes={lignes} />
          <div className="adm-pager">
            <p className="adm-muted">{premier}–{dernier} sur {formatNumber(total)}</p>
            <Pagination page={filtres.page} pageCount={nbPages} onChange={(page) => maj({ page })} />
          </div>
        </div>
      </DataState>
    </>
  );
}

/* ---------- Blocs de la page ---------- */
function Auteur({ nom }) {
  if (!nom) return <span className="adm-modname adm-muted">Compte inconnu</span>;
  return <span className="adm-modname"><Avatar size="s" name={nom} />{nom}</span>;
}

function Action({ action }) {
  const m = actionMeta(action);
  return <span className="adm-act" data-tone={m.tone}><Icon name={m.icon} filled size={20} />{m.label}</span>;
}

function TableJournal({ lignes }) {
  return (
    <Panel className="adm-card adm-card--flush adm-only-md">
      <div className="adm-scroll">
        <table className="adm-table">
          <thead><tr><th>Date et heure</th><th>Auteur</th><th>Action</th><th>Cible</th><th>Détail</th></tr></thead>
          <tbody>
            {lignes.map((e) => (
              <tr key={e.id}>
                <td className="adm-nowrap adm-muted"><time dateTime={e.created_at}>{fmtDateTime(e.created_at)}</time></td>
                <td><Auteur nom={e.moderateur_nom} /></td>
                <td><Action action={e.action} /></td>
                <td className="adm-strong">{cible(e)}</td>
                <td className="adm-muted">{e.details || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

function CartesJournal({ lignes }) {
  return (
    <ul className="adm-cards adm-only-xs">
      {lignes.map((e) => (
        <li key={e.id} className="adm-logcard">
          <Auteur nom={e.moderateur_nom} />
          <div>
            <Action action={e.action} />
            <span className="adm-strong">{cible(e)}</span>
            {e.details && <small className="adm-muted">{e.details}</small>}
          </div>
          <time className="adm-muted" dateTime={e.created_at}>{fmtDateTime(e.created_at)}</time>
        </li>
      ))}
    </ul>
  );
}
