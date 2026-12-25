// src/pages/admin/Promotions.jsx — D-117 Promotions globales, branchées sur /v1/admin/promotions (D2).
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Badge, Button, EmptyState, FormAlert, IconButton, Input, Notice, Panel, useToast } from "../../components/ui";
import { ConfirmDialog, DataState, PageHeader, RowMenu } from "../../components/admin";
import { useAdminPromotions, useCreatePromotion, useDeletePromotion, useEndPromotion } from "../../hooks/useAdmin";
import { PROMO_STATUS } from "../../config/admin";
import { apiCode, fieldError } from "../../utils/apiErrors";
import { emptyPromotion, promotionSchema, toPromotionPayload } from "../../schemas/adminSchema";
import { apiMessage, fmtDate, promoStatus } from "../../utils/adminUtils";
import { formatNumber } from "../../utils/format";

export default function Promotions() {
  const toast = useToast();
  const { data, isPending, isError, refetch, isFetching } = useAdminPromotions();
  const createPromo = useCreatePromotion();
  const endPromo = useEndPromotion();
  const deletePromo = useDeletePromotion();
  const [showForm, setShowForm] = useState(false); // mobile : formulaire plein écran
  const [justCreated, setJustCreated] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const rows = (data ?? []).map((p) => ({ ...p, status: promoStatus(p) }));
  const active = rows.filter((r) => r.status === "active");
  const scheduled = rows.filter((r) => r.status === "programmee").length;
  const usesActive = active.reduce((s, r) => s + (r.uses || 0), 0);

  const create = (values, { setError, reset, setServerError }) => {
    const payload = toPromotionPayload(values);
    createPromo.mutate(payload, {
      onSuccess: (created) => {
        toast.success(`${payload.code} créé · −${payload.pct} % du ${fmtDate(payload.start)} au ${fmtDate(payload.end)}.`);
        setJustCreated(created?.id ?? null);
        setTimeout(() => setJustCreated(null), 6000);
        reset();
        setShowForm(false);
      },
      onError: (e) => {
        // 422 : l'erreur porte sur un champ précis (code déjà pris, pourcentage, dates…).
        const champs = { code: "code", reduction_pct: "pct", date_debut: "start", date_fin: "end", usage_max: "usageMax" };
        const trouves = Object.entries(champs).filter(([api]) => fieldError(e, api));
        trouves.forEach(([api, champ]) => setError(champ, { message: fieldError(e, api) }));
        if (!trouves.length) setServerError(apiMessage(e, "Création impossible pour le moment. Vos saisies sont conservées."));
      },
    });
  };

  const menuItems = (p) => [
    ...(p.status !== "terminee" ? [{ label: "Terminer maintenant", icon: "event_busy", onClick: () => endPromo.mutate({ id: p.id }, { onSuccess: () => toast.success(`${p.code} est terminé.`), onError: (e) => toast.error(apiMessage(e)) }) }] : []),
    { label: "Supprimer", icon: "delete", danger: true, onClick: () => setDeleteTarget(p) },
  ];

  return (
    <>
      <PageHeader title="Promotions globales"
        subtitle="Codes promo valables sur tout le site, pour toutes les boutiques. Ils s’ajoutent aux codes créés par les vendeurs Premium." />

      <div className="adm-split adm-split--promo">
        <div className="adm-stack">
          <div className="adm-grid adm-grid--3">
            <div className="adm-mini"><p>Codes actifs</p><strong>{isPending ? "—" : active.length}</strong></div>
            <div className="adm-mini"><p>Utilisations des codes actifs</p><strong>{isPending ? "—" : formatNumber(usesActive)}</strong></div>
            <div className="adm-mini"><p>Programmés</p><strong>{isPending ? "—" : scheduled}</strong></div>
          </div>

          <DataState isPending={isPending} isError={isError} hasData={Boolean(data)} onRetry={refetch} retrying={isFetching} errorMessage="Impossible de charger les promotions."
            isEmpty={rows.length === 0}
            empty={<Panel anchor><EmptyState icon="sell" title="Aucune promotion" action={<Button onClick={() => setShowForm(true)}>Créer la première promotion</Button>}>Les codes que vous créez apparaîtront ici.</EmptyState></Panel>}>
            <PromoTable rows={rows} highlightId={justCreated} menuItems={menuItems} />
            <PromoCards rows={rows} highlightId={justCreated} menuItems={menuItems} />
          </DataState>
        </div>

        <PromoForm onSubmit={create} pending={createPromo.isPending} open={showForm} onClose={() => setShowForm(false)} />
      </div>

      <div className="adm-sticky adm-only-xs"><Button fullWidth size="lg" leadingIcon="add" onClick={() => setShowForm(true)}>Nouvelle promotion</Button></div>

      {/* Suppression ; si le code a déjà servi (409 PROMO_USED), le même dialogue propose de le terminer. */}
      <ConfirmDialog open={Boolean(deleteTarget)}
        title={deleteTarget?.utilise ? `${deleteTarget?.code} a déjà servi` : `Supprimer le code ${deleteTarget?.code} ?`}
        confirmLabel={deleteTarget?.utilise ? "Terminer le code" : "Supprimer le code"}
        tone={deleteTarget?.utilise ? "primary" : "danger"}
        pending={deletePromo.isPending || endPromo.isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          const cible = deleteTarget;
          if (cible.utilise) {
            endPromo.mutate({ id: cible.id }, {
              onSuccess: () => { toast.success(`${cible.code} est terminé.`); setDeleteTarget(null); },
              onError: (e) => { toast.error(apiMessage(e)); setDeleteTarget(null); },
            });
            return;
          }
          deletePromo.mutate({ id: cible.id }, {
            onSuccess: () => { toast.success(`Code ${cible.code} supprimé.`); setDeleteTarget(null); },
            onError: (e) => {
              // Un code déjà utilisé reste dans l'historique des commandes : on peut seulement le terminer.
              if (apiCode(e) === "PROMO_USED") { setDeleteTarget({ ...cible, utilise: true }); return; }
              toast.error(apiMessage(e));
              setDeleteTarget(null);
            },
          });
        }}>
        {deleteTarget?.utilise
          ? "Des commandes ont été passées avec ce code : il reste dans leur historique et ne peut pas être supprimé. Vous pouvez le terminer pour qu’il ne serve plus."
          : "Le code ne pourra plus être utilisé. Les commandes déjà passées avec ce code ne sont pas modifiées."}
      </ConfirmDialog>
    </>
  );
}

/* ---------- Blocs de la page ---------- */
const Code = ({ code }) => <span className="adm-code">{code}</span>;
const Reduction = ({ p }) => (p.pct != null ? `−${String(p.pct).replace(".", ",")} %` : `−${formatNumber(p.montant)} FCFA`);
const Usages = ({ p }) => `${formatNumber(p.uses)}${p.usageMax ? ` / ${formatNumber(p.usageMax)}` : ""}`;
const StatusBadge = ({ status }) => <Badge tone={PROMO_STATUS[status].tone}>{PROMO_STATUS[status].label}</Badge>;

function PromoTable({ rows, highlightId, menuItems }) {
  return (
    <Panel className="adm-card adm-card--flush adm-only-md">
      <table className="adm-table">
        <thead><tr><th>Code</th><th>Réduction</th><th>Période</th><th>Utilisations</th><th>Statut</th><th><span className="sr-only">Actions</span></th></tr></thead>
        <tbody>
          {rows.map((p) => (
            <tr key={p.id} data-new={p.id === highlightId || undefined}>
              <td><Code code={p.code} /></td>
              <td className="adm-strong"><Reduction p={p} /></td>
              <td className="adm-muted">{fmtDate(p.start)} → {fmtDate(p.end)}</td>
              <td><Usages p={p} /></td>
              <td><StatusBadge status={p.status} /></td>
              <td className="is-num"><RowMenu items={menuItems(p)} label={`Actions pour ${p.code}`} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </Panel>
  );
}

function PromoCards({ rows, highlightId, menuItems }) {
  return (
    <ul className="adm-cards adm-only-xs">
      {rows.map((p) => (
        <li key={p.id} className="adm-promocard" data-new={p.id === highlightId || undefined}>
          <div className="adm-promocard__top"><Code code={p.code} /><strong><Reduction p={p} /></strong><StatusBadge status={p.status} /><RowMenu items={menuItems(p)} label={`Actions pour ${p.code}`} /></div>
          <small className="adm-muted">{fmtDate(p.start)} → {fmtDate(p.end)} · <Usages p={p} /> utilisation{p.uses > 1 ? "s" : ""}</small>
        </li>
      ))}
    </ul>
  );
}

/** Formulaire (react-hook-form + zod). Desktop : colonne · tablette : sous le tableau · mobile : plein écran. */
function PromoForm({ onSubmit, pending, open, onClose }) {
  const [serverError, setServerError] = useState("");
  const { register, handleSubmit, setError, reset, formState: { errors } } = useForm({ resolver: zodResolver(promotionSchema), defaultValues: emptyPromotion() });
  const cancel = () => { reset(emptyPromotion()); setServerError(""); onClose?.(); };

  return (
    <div className="adm-promoform" data-open={open || undefined}>
      <Panel className="adm-card">
        <form noValidate className="adm-stack"
          onSubmit={handleSubmit((values) => { setServerError(""); onSubmit(values, { setError, reset: () => reset(emptyPromotion()), setServerError }); })}>
          <div className="adm-promoform__bar"><IconButton icon="arrow_back" variant="ghost" aria-label="Fermer le formulaire" onClick={cancel} /><p>Nouvelle promotion</p></div>
          <h2 className="t-h3 adm-promoform__title">Nouvelle promotion globale</h2>
          {serverError && <FormAlert message={serverError} />}
          <Input label="Code" className="adm-codeinput" autoCapitalize="characters" maxLength={20} error={errors.code?.message}
            {...register("code", { setValueAs: (v) => String(v).toUpperCase().replace(/\s/g, "") })} />
          <Input label="Réduction" type="number" inputMode="numeric" min="1" max="90" trailing={<span className="adm-unit">%</span>}
            error={errors.pct?.message} hint="Pourcentage appliqué au prix des articles, hors livraison." {...register("pct")} />
          <div className="adm-dates">
            <Input label="Début" type="date" leadingIcon="calendar_today" error={errors.start?.message} {...register("start")} />
            <Input label="Fin" type="date" leadingIcon="calendar_today" error={errors.end?.message} {...register("end")} />
          </div>
          <Input label="Nombre d’utilisations maximum" optional type="number" inputMode="numeric" min="1"
            hint="Laissez vide pour un nombre illimité." error={errors.usageMax?.message} {...register("usageMax")} />
          <Notice variant="warning" icon="info">Le code sera utilisable par tous les acheteurs, sur toutes les boutiques, dès la date de début.</Notice>
          <div className="adm-formactions">
            <Button variant="tertiary" onClick={cancel} disabled={pending}>Annuler</Button>
            <Button type="submit" size="lg" loading={pending} loadingLabel="Création…">Créer la promotion</Button>
          </div>
        </form>
      </Panel>
    </div>
  );
}
