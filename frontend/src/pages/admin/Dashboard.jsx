// src/pages/admin/Dashboard.jsx — D-020 Tableau de bord
import { useState } from "react";
import { Link } from "react-router-dom";
import { Badge, Icon, Panel } from "../../components/ui";
import { BarChart, DataState, DemoBadge, PageHeader, SegmentedControl, StatCard } from "../../components/admin";
import { useAdminDashboard } from "../../hooks/useAdmin";
import { DASHBOARD_PERIODS, MOCK, ORDER_STATUS, PERIOD_LABEL } from "../../config/admin";
import { formatNumber } from "../../utils/format";

export default function Dashboard() {
  const [period, setPeriod] = useState("30j");
  const { data, isPending, isError, refetch, isFetching } = useAdminDashboard(period);
  const today = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).toUpperCase();

  return (
    <>
      <PageHeader
        eyebrow={today} title="Tableau de bord" badge={MOCK.dashboard && <DemoBadge />}
        actions={<SegmentedControl label="Période" options={DASHBOARD_PERIODS} value={period} onChange={setPeriod} />}
      />

      <DataState isPending={isPending} isError={isError} hasData={Boolean(data)} onRetry={refetch} retrying={isFetching}
        errorMessage="Impossible de charger le tableau de bord. Réessayez dans quelques instants." skeleton={<DashboardSkeleton />}>
        {data && (
          <div className="adm-stack" aria-busy={isFetching || undefined}>
            <KpiGrid kpis={data.kpis} />
            <div className="adm-grid adm-grid--chart">
              <OrdersChart period={period} series={data.series} total={data.total} />
              <PaymentsAndAlerts payments={data.payments} alerts={data.alerts} />
            </div>
            <RecentOrders orders={data.orders} />
          </div>
        )}
      </DataState>
    </>
  );
}

/* ---------- Blocs de la page ---------- */
function KpiGrid({ kpis }) {
  return (
    <section className="adm-grid adm-grid--4" aria-label="Indicateurs clés">
      <StatCard label="Utilisateurs" value={formatNumber(kpis.utilisateurs.value)} delta={kpis.utilisateurs.delta} icon="group" tone="primary" />
      <StatCard label="Annonces actives" value={formatNumber(kpis.annonces.value)} delta={kpis.annonces.delta} icon="inventory_2" tone="info" />
      <StatCard label="Commandes" value={formatNumber(kpis.commandes.value)} delta={kpis.commandes.delta} icon="receipt_long" tone="success" />
      <StatCard label="Chiffre d’affaires" value={String(kpis.chiffre_affaires.value).replace(".", ",")} unit={` ${kpis.chiffre_affaires.unit} FCFA`} delta={kpis.chiffre_affaires.delta} icon="payments" tone="gold" />
    </section>
  );
}

function OrdersChart({ period, series, total }) {
  return (
    <Panel className="adm-card">
      <div className="adm-card__head">
        <h2 className="t-h3">{period === "12m" ? "Commandes par mois" : "Commandes par jour"}</h2>
        <p className="adm-muted">{PERIOD_LABEL[period]} · {formatNumber(total)} commandes</p>
      </div>
      <BarChart data={series} ariaLabel={`Commandes, ${PERIOD_LABEL[period]} : ${formatNumber(total)} au total`} />
    </Panel>
  );
}

function PaymentsAndAlerts({ payments, alerts }) {
  const links = [
    { to: "/admin/moderation", tone: "warning", icon: "fact_check", count: alerts.annonces_moderation, text: "annonces", rest: "en attente de modération" },
    { to: "/admin/signalements", tone: "error", icon: "flag", count: alerts.signalements, text: "signalements", rest: "à traiter" },
    { to: "/admin/commandes?statut=litige", tone: "error", icon: "error", count: alerts.litiges, text: "commandes", rest: "en litige" },
  ];
  return (
    <Panel className="adm-card">
      <h2 className="t-h3">Modes de paiement</h2>
      <div className="adm-paybar" aria-hidden="true"><span style={{ width: "100%" }} /></div>
      <ul className="adm-paylist">
        {payments.map((p) => (
          <li key={p.label}>
            <span className="adm-dot" data-tone={p.tone} aria-hidden="true" />
            <span>{p.label}</span>
            <strong>{p.soon ? <span className="adm-muted">Bientôt</span> : `${p.share} %`}</strong>
          </li>
        ))}
      </ul>
      <hr className="sep" />
      <div className="adm-alerts">
        {links.map((a) => (
          <Link key={a.to} to={a.to} className="adm-alert" data-tone={a.tone}>
            <Icon name={a.icon} size={22} />
            <span><b>{a.count} {a.text}</b> {a.rest}</span>
            <Icon name="chevron_right" size={20} />
          </Link>
        ))}
      </div>
    </Panel>
  );
}

function RecentOrders({ orders }) {
  return (
    <Panel className="adm-card adm-card--flush">
      <div className="adm-card__head adm-card__head--pad">
        <h2 className="t-h3">Dernières commandes</h2>
        <Link to="/admin/commandes" className="ui-link adm-linkarrow">Toutes les commandes <Icon name="arrow_forward" size={18} /></Link>
      </div>
      <div className="adm-scroll">
        <table className="adm-table">
          <thead><tr><th>N° commande</th><th>Acheteur</th><th>Vendeur</th><th className="is-num">Montant</th><th>Paiement</th><th>Statut</th></tr></thead>
          <tbody>
            {orders.map((o) => {
              const s = ORDER_STATUS[o.status] ?? ORDER_STATUS.confirmee;
              return (
                <tr key={o.id}>
                  <td className="adm-strong">{o.id}</td><td>{o.buyer}</td><td className="adm-muted">{o.seller}</td>
                  <td className="is-num adm-strong">{formatNumber(o.amount)} FCFA</td><td className="adm-muted">{o.payment}</td>
                  <td><Badge tone={s.tone} icon={s.icon}>{s.label}</Badge></td>
                </tr>
              );
            })}
          </tbody>
        </table>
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
