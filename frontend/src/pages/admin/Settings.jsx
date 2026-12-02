// src/pages/admin/Settings.jsx — Paramètres du site : frais de livraison par ville + documents légaux
import { useEffect, useState } from "react";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, FormAlert, Icon, Input, Notice, Panel, Switch, useToast } from "../../components/ui";
import { DataState, DemoBadge, PageHeader, RichTextEditor, SegmentedControl, SkeletonRows, TopbarActions } from "../../components/admin";
import { useAdminSettings, useSaveSettings } from "../../hooks/useAdmin";
import { LEGAL_DOCS, MAX_DELIVERY_FEE, MOCK } from "../../config/admin";
import { settingsSchema, toSettingsPayload } from "../../schemas/adminSchema";
import { apiMessage, fmtDate, sanitizeHtml } from "../../utils/adminUtils";

export default function Settings() {
  const { data, isPending, isError, refetch, isFetching } = useAdminSettings();
  return (
    <>
      <PageHeader title="Paramètres du site" badge={MOCK.settings && <DemoBadge />}
        subtitle="Frais de livraison par ville et documents légaux affichés sur le site." />
      <DataState isPending={isPending} isError={isError} hasData={Boolean(data)} onRetry={refetch} retrying={isFetching}
        errorMessage="Impossible de charger les paramètres." skeleton={<SkeletonRows count={5} height={64} />}>
        {data && <SettingsForm settings={data} />}
      </DataState>
    </>
  );
}

const PREVIEW_VIEWS = [{ id: "edit", label: "Éditer" }, { id: "preview", label: "Aperçu" }];

function SettingsForm({ settings }) {
  const toast = useToast();
  const save = useSaveSettings();
  const [serverError, setServerError] = useState("");
  const [docKey, setDocKey] = useState(LEGAL_DOCS[0].id);
  const [view, setView] = useState("edit");

  const { register, control, handleSubmit, reset, watch, formState: { errors, isDirty } } = useForm({
    resolver: zodResolver(settingsSchema),
    defaultValues: settings,
  });
  // keyName : on garde notre propre « id » de ville dans les valeurs du formulaire
  const { fields, append, remove } = useFieldArray({ control, name: "fees", keyName: "_key" });

  // Avertit avant de quitter la page avec des modifications non enregistrées
  useEffect(() => {
    if (!isDirty) return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty]);

  const onSubmit = (values) => {
    setServerError("");
    save.mutate(toSettingsPayload(values), {
      onSuccess: (saved) => { toast.success("Paramètres enregistrés."); reset(saved ?? values); },
      onError: (e) => setServerError(apiMessage(e, "Enregistrement impossible pour le moment. Vos modifications sont conservées.")),
    });
  };

  const cancel = () => { reset(settings); setServerError(""); };
  const saved = settings.docs[docKey];
  const currentHtml = watch(`docs.${docKey}.html`);

  const actions = (
    <>
      <Button variant="tertiary" onClick={cancel} disabled={save.isPending}>Annuler</Button>
      <Button type="submit" form="settings-form" loading={save.isPending} loadingLabel="Enregistrement…">Enregistrer</Button>
    </>
  );

  return (
    <form id="settings-form" noValidate onSubmit={handleSubmit(onSubmit)} className="adm-stack">
      {serverError && <FormAlert message={serverError} />}

      <div className="adm-split adm-split--settings">
        {/* ----- Frais de livraison ----- */}
        <Panel className="adm-card adm-stack">
          <div>
            <div className="adm-iconhead"><Icon name="local_shipping" size={24} /><h2 className="t-h3">Frais de livraison</h2></div>
            <p className="adm-muted adm-small">Montant facturé à l’acheteur selon la ville de livraison (max. {MAX_DELIVERY_FEE.toLocaleString("fr-FR")} FCFA).</p>
          </div>
          <div className="adm-fees">
            {fields.map((f, i) => (
              <div key={f._key} className="adm-fee">
                {f.custom
                  ? <Input placeholder="Nom de la ville" aria-label={`Nom de la ville n°${i + 1}`} error={errors.fees?.[i]?.city?.message} {...register(`fees.${i}.city`)} />
                  : <label htmlFor={`fee-${f.id}`}>{f.city}</label>}
                <Input id={`fee-${f.id}`} type="number" inputMode="numeric" min="0" max={MAX_DELIVERY_FEE} aria-label={f.custom ? `Frais de livraison de la ville n°${i + 1}` : `Frais de livraison ${f.city}`}
                  trailing={<span className="adm-unit">FCFA</span>} error={errors.fees?.[i]?.amount?.message} {...register(`fees.${i}.amount`)} />
                {f.custom && <Button variant="tertiary" size="sm" leadingIcon="delete" onClick={() => remove(i)}>Retirer</Button>}
              </div>
            ))}
          </div>
          <Button variant="secondary" size="sm" leadingIcon="add" className="adm-addcity"
            onClick={() => append({ id: `ville-${Date.now()}`, city: "", amount: "", custom: true }, { shouldFocus: true })}>Ajouter une ville</Button>
        </Panel>

        {/* ----- Documents légaux ----- */}
        <Panel className="adm-card adm-card--flush">
          <div className="adm-docs__head">
            <div className="adm-utabs" role="tablist" aria-label="Documents légaux">
              {LEGAL_DOCS.map((d) => (
                <button key={d.id} type="button" role="tab" aria-selected={docKey === d.id} onClick={() => setDocKey(d.id)}>{d.label}</button>
              ))}
            </div>
            <SegmentedControl label="Mode d’affichage" options={PREVIEW_VIEWS} value={view} onChange={setView} />
          </div>

          <div role="tabpanel">
            {view === "edit" ? (
              <Controller key={docKey} control={control} name={`docs.${docKey}.html`}
                render={({ field }) => <RichTextEditor value={field.value ?? ""} onChange={field.onChange} label={`Contenu : ${LEGAL_DOCS.find((d) => d.id === docKey).label}`} />} />
            ) : (
              <div className="adm-docs__preview">
                {/* HTML assaini à la saisie ET ici avant affichage */}
                <div className="adm-prose" dangerouslySetInnerHTML={{ __html: sanitizeHtml(currentHtml) }} />
              </div>
            )}
          </div>

          <div className="adm-docs__foot">
            <Switch key={docKey} label={<span className="switch-label"><strong>Exiger l’acceptation</strong><small>Les utilisateurs devront accepter la nouvelle version à leur prochaine connexion.</small></span>}
              {...register(`docs.${docKey}.requireAccept`)} />
            <small className="adm-muted">
              {saved?.version ? `Version ${saved.version}` : "Jamais publié"}{saved?.publishedAt ? ` · publiée le ${fmtDate(saved.publishedAt)}` : ""}
            </small>
          </div>
        </Panel>
      </div>

      {isDirty && (
        <Notice variant="info" icon="edit_note">Vous avez des modifications non enregistrées. Toute modification d’un document légal crée une nouvelle version.</Notice>
      )}

      {/* Desktop : boutons dans la barre supérieure · mobile/tablette : barre fixe en bas */}
      {isDirty && <TopbarActions>{actions}</TopbarActions>}
      {isDirty && <div className="adm-savebar adm-only-sm-lg">{actions}</div>}
    </form>
  );
}
