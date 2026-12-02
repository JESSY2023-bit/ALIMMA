// src/pages/admin/ModerationLog.jsx — Journal des modérateurs (lecture seule, filtrable)
import { useMemo, useState } from "react";
import { Avatar, Button, EmptyState, Icon, Input, Pagination, Panel, Select } from "../../components/ui";
import { Chip, DataState, DemoBadge, PageHeader } from "../../components/admin";
import { useModerationLog, useModerators } from "../../hooks/useAdmin";
import { ACTION_GROUPS, MOCK, PAGE_SIZES, actionMeta } from "../../config/admin";
import { defaultLogFilters, mergeLogFilters } from "../../schemas/adminSchema";
import { fmtDateTime } from "../../utils/adminUtils";
import { formatNumber } from "../../utils/format";

export default function ModerationLog() {
  const initial = useMemo(() => defaultLogFilters({ demo: MOCK.moderationLog }), []);
  const [filters, setFilters] = useState(initial);
  const update = (patch) => setFilters((f) => mergeLogFilters(f, patch));
  const reset = () => setFilters(initial);
  const isDefault = ["moderator", "from", "to", "group"].every((k) => filters[k] === initial[k]);

  const { data, isPending, isError, refetch, isFetching } = useModerationLog(filters);
  const { data: moderators = [] } = useModerators();
  const rows = data?.data ?? [];
  const pagination = data?.pagination ?? { page: 1, par_page: PAGE_SIZES.log, total: rows.length, total_pages: 1 };
  const byId = useMemo(() => new Map(moderators.map((m) => [m.id, m])), [moderators]);
  const withModerator = rows.map((e) => ({ ...e, moderator: e.moderator ?? byId.get(e.moderator_id) }));

  const moderatorOptions = [{ value: "", label: "Tous les modérateurs" }, ...moderators.map((m) => ({ value: String(m.id), label: m.actif ? m.nom : `${m.nom} (inactif)` }))];
  const first = (pagination.page - 1) * pagination.par_page + 1;
  const last = Math.min(pagination.page * pagination.par_page, pagination.total);

  return (
    <>
      <PageHeader
        title="Journal des modérateurs" badge={MOCK.moderationLog && <DemoBadge />}
        subtitle={isPending ? "Chargement…" : `${formatNumber(pagination.total)} action${pagination.total > 1 ? "s" : ""} sur la période. Le journal est en lecture seule : les entrées ne peuvent être ni modifiées ni supprimées.`}
      />

      <Panel className="adm-card adm-filters">
        <div className="adm-logfilters">
          <Select label="Modérateur" options={moderatorOptions} value={filters.moderator} onChange={(e) => update({ moderator: e.target.value })} />
          <div>
            <span className="ui-label" id="log-period">Période</span>
            <div className="adm-daterange" role="group" aria-labelledby="log-period">
              <Input type="date" aria-label="Du" value={filters.from} max={filters.to || undefined} onChange={(e) => update({ from: e.target.value })} />
              <span aria-hidden="true">→</span>
              <Input type="date" aria-label="Au" value={filters.to} min={filters.from || undefined} onChange={(e) => update({ to: e.target.value })} />
            </div>
          </div>
          <div>
            <span className="ui-label" id="log-group">Type d’action</span>
            <div className="adm-filterbar" role="group" aria-labelledby="log-group">
              {ACTION_GROUPS.map((g) => <Chip key={g.id} active={filters.group === g.id} onClick={() => update({ group: g.id })}>{g.label}</Chip>)}
            </div>
          </div>
          <div className="adm-logfilters__actions">
            <Button variant="tertiary" leadingIcon="restart_alt" className="adm-logfilters__reset" onClick={reset} disabled={isDefault}>Réinitialiser</Button>
          </div>
        </div>
      </Panel>

      <DataState isPending={isPending} isError={isError} hasData={Boolean(data)} onRetry={refetch} retrying={isFetching}
        errorMessage="Impossible de charger le journal. Réessayez dans quelques instants."
        isEmpty={withModerator.length === 0}
        empty={<Panel anchor><EmptyState icon="history" title="Aucune action sur cette période" action={<Button variant="secondary" onClick={reset}>Réinitialiser les filtres</Button>}>Modifiez les dates ou le type d’action pour élargir la recherche.</EmptyState></Panel>}>
        <div aria-busy={isFetching || undefined} className="adm-stack">
          <LogTable rows={withModerator} />
          <LogCards rows={withModerator} />
          <div className="adm-pager">
            <p className="adm-muted">{first}–{last} sur {formatNumber(pagination.total)}</p>
            <Pagination page={pagination.page} pageCount={pagination.total_pages} onChange={(page) => update({ page })} />
          </div>
        </div>
      </DataState>
    </>
  );
}

/* ---------- Blocs de la page ---------- */
function ModName({ moderator }) {
  if (!moderator) return <span className="adm-modname adm-muted">Modérateur inconnu</span>;
  return (
    <span className="adm-modname" data-inactive={moderator.actif === false || undefined}>
      <Avatar size="s" name={moderator.nom} />
      {moderator.nom}
      {moderator.actif === false && <small>(inactif)</small>}
    </span>
  );
}

function Action({ action }) {
  const m = actionMeta(action);
  return <span className="adm-act" data-tone={m.tone}><Icon name={m.icon} filled size={20} />{m.label}</span>;
}

function LogTable({ rows }) {
  return (
    <Panel className="adm-card adm-card--flush adm-only-md">
      <div className="adm-scroll">
        <table className="adm-table">
          <thead><tr><th>Date et heure</th><th>Modérateur</th><th>Action</th><th>Cible</th><th>Détail</th></tr></thead>
          <tbody>
            {rows.map((e) => (
              <tr key={e.id}>
                <td className="adm-nowrap adm-muted"><time dateTime={e.at}>{fmtDateTime(e.at)}</time></td>
                <td><ModName moderator={e.moderator} /></td>
                <td><Action action={e.action} /></td>
                <td className="adm-strong">{e.cible}</td>
                <td className="adm-muted">{e.detail || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

function LogCards({ rows }) {
  return (
    <ul className="adm-cards adm-only-xs">
      {rows.map((e) => (
        <li key={e.id} className="adm-logcard">
          <ModName moderator={e.moderator} />
          <div>
            <Action action={e.action} />
            <span className="adm-strong">{e.cible}</span>
            {e.detail && <small className="adm-muted">{e.detail}</small>}
          </div>
          <time className="adm-muted" dateTime={e.at}>{fmtDateTime(e.at)}</time>
        </li>
      ))}
    </ul>
  );
}
