// src/pages/admin/Settings.jsx — Paramètres du site (D-024), branchés sur GET/PATCH /v1/admin/parametres (D2).
// Le backend fixe la liste des clés modifiables et leur type (entier, décimal, texte) ;
// seuls les champs modifiés sont envoyés, en une fois (tout ou rien, chaque changement va au journal).
import { useEffect, useMemo, useState } from "react";
import { Button, FormAlert, Icon, Input, Panel, useToast } from "../../components/ui";
import { DataState, PageHeader, SkeletonRows } from "../../components/admin";
import { useAdminSettings, useSaveSettings } from "../../hooks/useAdmin";
import { SETTINGS_META } from "../../config/admin";
import { apiMessage } from "../../utils/adminUtils";
import { fieldError } from "../../utils/apiErrors";

export default function Settings() {
  const { data, isPending, isError, refetch, isFetching } = useAdminSettings();
  return (
    <>
      <PageHeader title="Paramètres du site"
        subtitle="Frais, commission et liens légaux appliqués à tout le site. Chaque modification est enregistrée au journal." />
      <DataState isPending={isPending} isError={isError} hasData={Array.isArray(data)} onRetry={refetch} retrying={isFetching}
        errorMessage="Impossible de charger les paramètres." skeleton={<SkeletonRows count={5} height={64} />}>
        {/* La clé recrée le formulaire quand le backend renvoie de nouvelles valeurs. */}
        {Array.isArray(data) && <SettingsForm key={JSON.stringify(data)} parametres={data} />}
      </DataState>
    </>
  );
}

/** Valeurs du formulaire : texte saisi par clé ("" = valeur par défaut du backend). */
const versFormulaire = (parametres) => Object.fromEntries(parametres.map((p) => [p.cle, p.valeur ?? ""]));

function SettingsForm({ parametres }) {
  const toast = useToast();
  const save = useSaveSettings();
  const initial = useMemo(() => versFormulaire(parametres), [parametres]);
  const [valeurs, setValeurs] = useState(initial);
  const [erreurs, setErreurs] = useState({});
  const [erreurServeur, setErreurServeur] = useState("");

  const modifies = Object.fromEntries(Object.entries(valeurs).filter(([cle, v]) => String(v).trim() !== String(initial[cle]).trim()));
  const aModifier = Object.keys(modifies).length > 0;

  // Avertit avant de quitter la page avec des modifications non enregistrées.
  useEffect(() => {
    if (!aModifier) return undefined;
    const avertir = (e) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", avertir);
    return () => window.removeEventListener("beforeunload", avertir);
  }, [aModifier]);

  const envoyer = (e) => {
    e.preventDefault();
    setErreurServeur("");
    setErreurs({});
    save.mutate(modifies, {
      onSuccess: () => toast.success("Paramètres enregistrés."),
      onError: (err) => {
        const parChamp = Object.fromEntries(Object.keys(modifies).map((cle) => [cle, fieldError(err, cle)]).filter(([, m]) => m));
        setErreurs(parChamp);
        if (!Object.keys(parChamp).length) setErreurServeur(apiMessage(err, "Enregistrement impossible pour le moment. Vos modifications sont conservées."));
      },
    });
  };

  return (
    <form noValidate onSubmit={envoyer} className="adm-stack">
      {erreurServeur && <FormAlert message={erreurServeur} />}
      <div className="adm-settings">
        {parametres.map((p) => {
          const meta = SETTINGS_META[p.cle] ?? { label: p.cle, icon: "tune" };
          const nombre = p.type === "entier" || p.type === "decimal";
          return (
            <Panel key={p.cle} className="adm-card adm-setting">
              <div className="adm-iconhead"><Icon name={meta.icon} size={24} /><h2 className="t-h3">{meta.label}</h2></div>
              <Input
                label={meta.unit ? `${meta.label} (${meta.unit})` : meta.label}
                type={nombre ? "number" : "url"}
                inputMode={p.type === "entier" ? "numeric" : p.type === "decimal" ? "decimal" : "url"}
                min={nombre ? 0 : undefined} max={p.type === "decimal" ? 100 : undefined} step={p.type === "decimal" ? "0.1" : undefined}
                placeholder={p.valeur == null ? "Valeur par défaut" : undefined}
                value={valeurs[p.cle] ?? ""}
                onChange={(e) => {
                  setValeurs((v) => ({ ...v, [p.cle]: e.target.value }));
                  // L'erreur du serveur ne vaut plus pour une nouvelle saisie.
                  setErreurs((e) => ({ ...e, [p.cle]: undefined }));
                }}
                hint={meta.hint || p.description}
                error={erreurs[p.cle]}
              />
            </Panel>
          );
        })}
      </div>
      <div className="adm-actions-end">
        <Button variant="tertiary" type="button" onClick={() => { setValeurs(initial); setErreurs({}); setErreurServeur(""); }} disabled={!aModifier || save.isPending}>Annuler</Button>
        <Button type="submit" disabled={!aModifier} loading={save.isPending} loadingLabel="Enregistrement…">
          Enregistrer{aModifier ? ` (${Object.keys(modifies).length})` : ""}
        </Button>
      </div>
    </form>
  );
}
