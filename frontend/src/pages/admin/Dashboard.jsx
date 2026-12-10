// src/pages/admin/Dashboard.jsx — D-020 Tableau de bord, branché sur GET /v1/admin/statistiques (D2).
// Deux familles de chiffres :
//  - l'état actuel de la plateforme (utilisateurs, annonces, files à traiter), indépendant de la période ;
//  - l'activité de la période choisie (commandes, argent encaissé, litiges).
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Badge, Icon, Panel } from "../../components/ui";
import { BarChart, DataState, PageHeader, SegmentedControl, StatCard } from "../../components/admin";
import { useAdminDashboard } from "../../hooks/useAdmin";
import { STATUT_COMMANDE } from "../../config/statuts";
import { plusDays, toInputDate } from "../../utils/adminUtils";
import { formatNumber } from "../../utils/format";

// Période → bornes { du, au } envoyées à l'API ; « tout » = sans borne.
const PERIODES = [
  { id: "7j", label: "7 jours", jours: 7, texte: "7 derniers jours" },
  { id: "30j", label: "30 jours", jours: 30, texte: "30 derniers jours" },
  { id: "12m", label: "12 mois", jours: 365, texte: "12 derniers mois" },
  { id: "tout", label: "Tout", jours: null, texte: "depuis le lancement" },
];

const fcfa = (n) => `${formatNumber(n)} FCFA`;
// « 2026-12-10 » → « 10 déc. » (date locale, sans décalage de fuseau).
const jourCourt = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });

export default function Dashboard() {
  const [periodeId, setPeriodeId] = useState("30j");
  const periode = PERIODES.find((p) => p.id === periodeId);
  // Les bornes ne changent qu'avec la période (clé de cache stable).
  const bornes = useMemo(
    () => (periode.jours ? { du: plusDays(-(periode.jours - 1)), au: toInputDate() } : {}),
    [periode.jours],
  );
  const { data, isPending, isError, refetch, isFetching } = useAdminDashboard(bornes);
  const today = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).toUpperCase();

  return (
    <>
      <PageHeader
        eyebrow={today} title="Tableau de bord"
        actions={<SegmentedControl label="Période" options={PERIODES} value={periodeId} onChange={setPeriodeId} />}
      />

      <DataState isPending={isPending} isError={isError} hasData={Boolean(data)} onRetry={refetch} retrying={isFetching}
        errorMessage="Impossible de charger le tableau de bord. Réessayez dans quelques instants." skeleton={<DashboardSkeleton />}>
        {data && (
          <div className="adm-stack" aria-busy={isFetching || undefined}>
            <Plateforme s={data} />
            <div className="adm-grid adm-grid--chart">
              <Activite s={data} texte={periode.texte} />
              <ATraiter s={data} />
            </div>
          </div>
        )}
      </DataState>
    </>
  );
}

/* ---------- Blocs de la page ---------- */
function Plateforme({ s }) {
  return (
    <section className="adm-grid adm-grid--4" aria-label="État de la plateforme">
      <StatCard label="Utilisateurs actifs" value={formatNumber(s.nb_utilisateurs)} icon="group" tone="primary" />
      <StatCard label="Vendeurs" value={formatNumber(s.nb_vendeurs)} icon="storefront" tone="info" />
      <StatCard label="Annonces actives" value={formatNumber(s.nb_annonces_actives)} icon="inventory_2" tone="success" />
      <StatCard label="Volume payé" value={formatNumber(s.volume_paye_fcfa)} unit=" FCFA" icon="payments" tone="gold" />
    </section>
  );
}

function Activite({ s, texte }) {
  const statuts = Object.entries(s.commandes_par_statut ?? {}).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...statuts.map(([, n]) => n));
  const argent = [
    { label: "Encaissé (paiements bloqués)", valeur: s.volume_paye_fcfa },
    { label: "Commissions ALIMMA", valeur: s.commissions_fcfa },
    // « en attente » : opération lancée, pas encore confirmée par l'opérateur Mobile Money.
    { label: "Reversé aux vendeurs", valeur: s.reverse_vendeurs_fcfa, attente: s.reverse_en_attente_fcfa },
    { label: "Remboursé aux acheteurs", valeur: s.rembourse_fcfa, attente: s.rembourse_en_attente_fcfa },
  ];
  return (
    <Panel className="adm-card adm-stack">
      <div className="adm-card__head">
        <h2 className="t-h3">Commandes</h2>
        <p className="adm-muted">{texte} · {formatNumber(s.nb_commandes)} commande{s.nb_commandes > 1 ? "s" : ""}</p>
      </div>
      <Courbe serie={s.serie_commandes} />
      {statuts.length === 0 ? (
        <p className="adm-muted">Aucune commande sur la période.</p>
      ) : (
        <ul className="adm-statuts">
          {statuts.map(([statut, n]) => {
            const m = STATUT_COMMANDE[statut] ?? { label: statut, tone: "neutral", icon: "help" };
            return (
              <li key={statut}>
                <Badge tone={m.tone} icon={m.icon}>{m.label}</Badge>
                <span className="adm-statuts__barre" aria-hidden="true"><span style={{ width: `${(n / max) * 100}%` }} /></span>
                <strong>{formatNumber(n)}</strong>
              </li>
            );
          })}
        </ul>
      )}
      <hr className="sep" />
      <dl className="adm-argent">
        {argent.map((a) => (
          <div key={a.label}>
            <dt>{a.label}</dt>
            <dd>{fcfa(a.valeur)}{a.attente > 0 && <small className="adm-attente"> + {fcfa(a.attente)} en attente</small>}</dd>
          </div>
        ))}
        <div><dt>Litiges sur la période</dt><dd>{formatNumber(s.nb_litiges)} · {String(Math.round((s.taux_litiges ?? 0) * 1000) / 10).replace(".", ",")} % des remises</dd></div>
      </dl>
    </Panel>
  );
}

// Courbe des commandes par jour (D-020) : la période choisie, ou les 30 derniers jours ;
// le serveur s'arrête à 92 jours (les plus récents), d'où la mention sur 12 mois et « Tout ».
function Courbe({ serie }) {
  if (!serie?.length) return null;
  const data = serie.map((p) => ({ label: jourCourt(p.jour), value: p.commandes }));
  const total = data.reduce((n, d) => n + d.value, 0);
  const record = data.reduce((m, d) => (d.value > m.value ? d : m), data[0]);
  const resume = `${formatNumber(total)} commande${total > 1 ? "s" : ""} du ${data[0].label} au ${data[data.length - 1].label}`
    + (total ? `, au plus ${formatNumber(record.value)} le ${record.label}` : "");
  return (
    <div className="adm-courbe">
      <p className="adm-muted adm-small">Commandes par jour · {data.length} derniers jours</p>
      <BarChart data={data} className="adm-chart--compact" ariaLabel={`Commandes par jour : ${resume}`} />
    </div>
  );
}

function ATraiter({ s }) {
  const liens = [
    { to: "/admin/moderation", tone: "warning", icon: "fact_check", count: s.nb_annonces_en_attente, text: "annonces", rest: "en attente de modération" },
    { to: "/admin/signalements", tone: "error", icon: "flag", count: s.signalements_ouverts, text: "signalements", rest: "à traiter" },
    { to: "/admin/litiges", tone: "error", icon: "gavel", count: s.litiges_ouverts, text: "litiges", rest: "à arbitrer" },
  ];
  return (
    <Panel className="adm-card">
      <h2 className="t-h3">À traiter maintenant</h2>
      <p className="adm-muted adm-small">État en temps réel, quelle que soit la période.</p>
      <div className="adm-alerts">
        {liens.map((a) => (
          <Link key={a.to} to={a.to} className="adm-alert" data-tone={a.count ? a.tone : "neutral"}>
            <Icon name={a.icon} size={22} />
            <span><b>{formatNumber(a.count)} {a.text}</b> {a.rest}</span>
            <Icon name="chevron_right" size={20} />
          </Link>
        ))}
      </div>
    </Panel>
  );
}

function DashboardSkeleton() {
  return (
    <div className="adm-stack" aria-busy="true" aria-label="Chargement du tableau de bord">
      <div className="adm-grid adm-grid--4">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ height: 148, borderRadius: 24 }} />)}</div>
      <div className="adm-grid adm-grid--chart">
        <div className="skeleton" style={{ height: 320, borderRadius: 24 }} />
        <div className="skeleton" style={{ height: 320, borderRadius: 24 }} />
      </div>
    </div>
  );
}
