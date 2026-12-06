// // src/pages/admin/Categories.jsx — D-022 Gestion des catégories (API réelle : /v1/admin/categories)
// import { useState } from "react";
// import { Controller, useForm } from "react-hook-form";
// import { zodResolver } from "@hookform/resolvers/zod";
// import { Button, EmptyState, FormAlert, Icon, IconButton, Input, Notice, Panel, Select, Switch, useToast } from "../../components/ui";
// import { DataState, PageHeader, SkeletonRows } from "../../components/admin";
// import { useAdminCategories, useCreateCategory, useDeleteCategory, useReorderCategories, useUpdateCategory } from "../../hooks/useAdmin";
// import { CATEGORY_ICONS } from "../../config/admin";
// import { categorySchema, toCategoryPayload } from "../../schemas/adminSchema";
// import { apiMessage, computeReorder } from "../../utils/adminUtils";

// export default function Categories() {
//   const toast = useToast();
//   const { data, isPending, isError, refetch, isFetching } = useAdminCategories();
//   const roots = data ?? [];
//   const createCategory = useCreateCategory();
//   const updateCategory = useUpdateCategory();
//   const deleteCategory = useDeleteCategory();
//   const reorder = useReorderCategories();

//   const [expanded, setExpanded] = useState(() => new Set());
//   const [mode, setMode] = useState(null); // null | { type: "new" } | { type: "edit", id }
//   const [deleteTarget, setDeleteTarget] = useState(null);
//   const [deleteError, setDeleteError] = useState("");
//   const [dragging, setDragging] = useState(false);
//   const [live, setLive] = useState("");

//   const all = roots.flatMap((r) => [r, ...r.enfants]);
//   const editing = mode?.type === "edit" ? all.find((c) => c.id === mode.id) : null;
//   const subCount = roots.reduce((n, r) => n + r.enfants.length, 0);
//   const siblingsOf = (parentId) => (parentId ? roots.find((r) => r.id === parentId)?.enfants ?? [] : roots);

//   const toggle = (id) => setExpanded((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

//   const move = (parentId, id, toIndex) => {
//     const list = siblingsOf(parentId);
//     const { item, changes } = computeReorder(list, id, toIndex);
//     if (!changes.length) return;
//     setLive(`« ${item.nom} » déplacée en position ${toIndex + 1} sur ${list.length}.`);
//     reorder.mutate(changes, { onError: () => toast.error("L’ordre n’a pas pu être enregistré. Il a été rétabli.") });
//   };

//   const save = (values, { setServerError }) => {
//     const creating = mode.type === "new";
//     const parentRoot = values.parent_id ? roots.find((r) => r.id === Number(values.parent_id)) : null;
//     const payload = toCategoryPayload(values, { creating, siblings: parentRoot ? parentRoot.enfants.length : roots.length });
//     const done = (msg) => { toast.success(msg); setMode(null); };
//     const fail = (e) => setServerError(apiMessage(e, "L’enregistrement a échoué. Vérifiez les informations."));
//     if (creating) createCategory.mutate(payload, { onSuccess: () => done(`Catégorie « ${payload.nom} » créée.`), onError: fail });
//     else updateCategory.mutate({ id: editing.id, ...payload }, { onSuccess: () => done("Catégorie mise à jour."), onError: fail });
//   };

//   const confirmDelete = () =>
//     deleteCategory.mutate(deleteTarget.id, {
//       onSuccess: () => { toast.success(`Catégorie « ${deleteTarget.nom} » supprimée.`); if (mode?.id === deleteTarget.id) setMode(null); setDeleteTarget(null); },
//       onError: (e) => setDeleteError(e.response?.status === 409 ? "Suppression impossible : cette catégorie contient des sous-catégories ou des annonces. Déplacez-les d’abord." : apiMessage(e)),
//     });

//   return (
//     <>
//       <PageHeader
//         title="Catégories"
//         subtitle={isPending ? "Chargement…" : `${roots.length} catégorie${roots.length > 1 ? "s" : ""} · ${subCount} sous-catégorie${subCount > 1 ? "s" : ""}. Glissez-déposez pour changer l’ordre d’affichage sur le site.`}
//         actions={<Button leadingIcon="add" onClick={() => { setMode({ type: "new" }); setDeleteTarget(null); }}>Nouvelle catégorie</Button>}
//       />

//       <DataState isPending={isPending} isError={isError} hasData={Boolean(data)} onRetry={refetch} retrying={isFetching} errorMessage="Impossible de charger les catégories." skeleton={<SkeletonRows count={6} height={52} />}>
//         <div className="adm-split">
//           <div className="adm-stack">
//             <Panel className="adm-card adm-card--flush">
//               <CategoryTree roots={roots} expanded={expanded} selectedId={mode?.type === "edit" ? mode.id : null} dangerId={deleteTarget?.id}
//                 onToggle={toggle} onMove={move} onDragStateChange={setDragging}
//                 onEdit={(cat, parentId) => { setMode({ type: "edit", id: cat.id }); setDeleteTarget(null); if (parentId) setExpanded((s) => new Set(s).add(parentId)); }}
//                 onDelete={(cat) => { setDeleteTarget(cat); setDeleteError(""); }} />
//             </Panel>
//             <p className="adm-note" aria-live="polite">
//               <Icon name="info" size={18} />
//               {dragging ? "Déplacement en cours : relâchez sur une ligne du même niveau." : live || "Astuce : sélectionnez la poignée et utilisez les flèches haut et bas pour réordonner au clavier."}
//             </p>
//           </div>

//           <aside className="adm-stack adm-split__side">
//             {mode && (
//               <Panel className="adm-card">
//                 <CategoryForm key={mode.type === "edit" ? mode.id : "new"} category={editing} roots={roots} onSubmit={save} onCancel={() => setMode(null)} pending={createCategory.isPending || updateCategory.isPending} />
//               </Panel>
//             )}
//             {!mode && !deleteTarget && <Panel className="adm-card"><EmptyState icon="touch_app" title="Sélectionnez une catégorie">Modifiez-la avec le crayon ou créez-en une nouvelle.</EmptyState></Panel>}
//             {deleteTarget && (
//               <div className="adm-danger-panel" role="alert">
//                 <Icon name="warning" filled size={22} />
//                 <div>
//                   <p><strong>Supprimer « {deleteTarget.nom} » ?</strong> Cette action est définitive. Seule une catégorie vide (sans sous-catégorie ni annonce) peut être supprimée.</p>
//                   {deleteError && <Notice variant="error">{deleteError}</Notice>}
//                   <div className="adm-formactions">
//                     <Button variant="tertiary" onClick={() => setDeleteTarget(null)} disabled={deleteCategory.isPending}>Garder</Button>
//                     <Button variant="danger" onClick={confirmDelete} loading={deleteCategory.isPending} loadingLabel="Suppression…">Supprimer la catégorie</Button>
//                   </div>
//                 </div>
//               </div>
//             )}
//           </aside>
//         </div>
//       </DataState>
//     </>
//   );
// }

// /* ---------- Arbre (glisser-déposer natif + flèches clavier) ---------- */
// const isUrl = (v) => typeof v === "string" && /^(https?:|\/)/.test(v);
// const CatIcon = ({ value }) => <span className="adm-cat__icon">{isUrl(value) ? <img src={value} alt="" /> : <Icon name={value || "category"} size={22} />}</span>;

// function CategoryTree({ roots, expanded, selectedId, dangerId, onToggle, onEdit, onDelete, onMove, onDragStateChange }) {
//   const [drag, setDrag] = useState(null); // { id, parentId }
//   const [over, setOver] = useState(null);
//   const siblingsOf = (parentId) => (parentId ? roots.find((r) => r.id === parentId)?.enfants ?? [] : roots);
//   const setDragState = (value) => { setDrag(value); onDragStateChange?.(Boolean(value)); };

//   if (roots.length === 0) return <EmptyState icon="category" title="Aucune catégorie">Créez la première catégorie pour organiser les annonces.</EmptyState>;

//   const row = (cat, parentId = null) => {
//     const isChild = parentId !== null;
//     const hasChildren = !isChild && cat.enfants.length > 0;
//     return (
//       <li key={cat.id} className="adm-cat" data-child={isChild || undefined} data-selected={selectedId === cat.id || undefined} data-danger={dangerId === cat.id || undefined}
//         data-over={(over === cat.id && drag?.id !== cat.id) || undefined} data-dragging={drag?.id === cat.id || undefined}
//         draggable onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; setDragState({ id: cat.id, parentId }); }}
//         onDragEnd={() => { setDragState(null); setOver(null); }}
//         onDragOver={(e) => { if (drag && drag.parentId === parentId) { e.preventDefault(); setOver(cat.id); } }}
//         onDrop={(e) => { e.preventDefault(); if (drag && drag.parentId === parentId) onMove(parentId, drag.id, siblingsOf(parentId).findIndex((c) => c.id === cat.id)); setDragState(null); setOver(null); }}>
//         <button type="button" className="adm-cat__handle" aria-label={`Déplacer « ${cat.nom} » (flèches haut et bas)`}
//           onKeyDown={(e) => { if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return; e.preventDefault(); onMove(parentId, cat.id, siblingsOf(parentId).findIndex((c) => c.id === cat.id) + (e.key === "ArrowDown" ? 1 : -1)); }}>
//           <Icon name="drag_indicator" size={20} />
//         </button>
//         {!isChild && (hasChildren
//           ? <button type="button" className="adm-cat__chev" aria-expanded={expanded.has(cat.id)} aria-label={`${expanded.has(cat.id) ? "Replier" : "Déplier"} « ${cat.nom} »`} onClick={() => onToggle(cat.id)}><Icon name={expanded.has(cat.id) ? "expand_more" : "chevron_right"} size={22} /></button>
//           : <span className="adm-cat__chev" aria-hidden="true" />)}
//         <CatIcon value={cat.icone_url} />
//         <span className="adm-cat__name">{cat.nom}</span>
//         {typeof cat.nb_annonces === "number" && <span className="adm-muted adm-cat__count">{cat.nb_annonces.toLocaleString("fr-FR")} annonces</span>}
//         <IconButton icon="edit" variant="ghost" aria-label={`Modifier « ${cat.nom} »`} onClick={() => onEdit(cat, parentId)} />
//         <IconButton icon="delete" variant="ghost" className="adm-danger" aria-label={`Supprimer « ${cat.nom} »`} onClick={() => onDelete(cat)} />
//       </li>
//     );
//   };

//   return (
//     <ul className="adm-cats">
//       {roots.map((r) => (
//         <li key={r.id} className="adm-cats__group">
//           <ul>{row(r)}</ul>
//           {expanded.has(r.id) && r.enfants.length > 0 && <ul>{r.enfants.map((c) => row(c, r.id))}</ul>}
//         </li>
//       ))}
//     </ul>
//   );
// }

// /* ---------- Formulaire (react-hook-form + zod) ---------- */
// function CategoryForm({ category, roots, onSubmit, onCancel, pending }) {
//   const editing = Boolean(category);
//   const hasChildren = editing && category.enfants?.length > 0;
//   const [serverError, setServerError] = useState("");
//   const { register, control, handleSubmit, formState: { errors } } = useForm({
//     resolver: zodResolver(categorySchema),
//     defaultValues: { nom: category?.nom ?? "", parent_id: category?.parent_id ? String(category.parent_id) : "", icone_url: category?.icone_url ?? "" },
//   });
//   const parentOptions = [{ value: "", label: "Aucune (catégorie principale)" }, ...roots.filter((r) => r.id !== category?.id).map((r) => ({ value: String(r.id), label: r.nom }))];

//   return (
//     <form noValidate onSubmit={handleSubmit((values) => { setServerError(""); onSubmit(values, { setServerError }); })} className="adm-stack">
//       <h2 className="t-h3">{editing ? `Modifier « ${category.nom} »` : "Nouvelle catégorie"}</h2>
//       {serverError && <FormAlert message={serverError} />}
//       <Input label="Nom" autoFocus error={errors.nom?.message} {...register("nom")} />
//       <Select label="Catégorie parente" options={parentOptions} disabled={hasChildren} {...register("parent_id")}
//         hint={hasChildren ? "Cette catégorie contient des sous-catégories : elle reste principale." : "Laissez vide pour une catégorie principale."} />
//       <Controller control={control} name="icone_url" render={({ field }) => (
//         <fieldset className="adm-iconpick">
//           <legend className="ui-label">Icône</legend>
//           <div role="radiogroup" aria-label="Icône de la catégorie">
//             {CATEGORY_ICONS.map((name) => (
//               <button key={name} type="button" role="radio" aria-checked={field.value === name} aria-label={name.replace(/_/g, " ")} onClick={() => field.onChange(name)}><Icon name={name} size={22} /></button>
//             ))}
//           </div>
//         </fieldset>
//       )} />
//       <Switch disabled className="ui-check--between" label={<span className="switch-label"><strong>Visible sur le site</strong><small>Bientôt disponible</small></span>} />
//       <div className="adm-formactions">
//         <Button variant="tertiary" onClick={onCancel} disabled={pending}>Annuler</Button>
//         <Button type="submit" loading={pending} loadingLabel="Enregistrement…">Enregistrer</Button>
//       </div>
//     </form>
//   );
// }


// src/pages/admin/Categories.jsx — D-022 Gestion des catégories (API réelle : /v1/admin/categories)
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, EmptyState, FormAlert, Icon, IconButton, Input, Notice, Panel, Select, Switch, useToast } from "../../components/ui";
import { DataState, PageHeader, SkeletonRows } from "../../components/admin";
import { useAdminCategories, useCreateCategory, useDeleteCategory, useReorderCategories, useUpdateCategory } from "../../hooks/useAdmin";
import { CATEGORY_ICONS } from "../../config/admin";
import { categorySchema, toCategoryPayload } from "../../schemas/adminSchema";
import { apiMessage, computeReorder } from "../../utils/adminUtils";

export default function Categories() {
  const toast = useToast();
  const { data, isPending, isError, error, refetch, isFetching } = useAdminCategories();
  const roots = data ?? [];
  const createCategory = useCreateCategory();
  const updateCategory = useUpdateCategory();
  const deleteCategory = useDeleteCategory();
  const reorder = useReorderCategories();

  const [expanded, setExpanded] = useState(() => new Set());
  const [mode, setMode] = useState(null); // null | { type: "new" } | { type: "edit", id }
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteError, setDeleteError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [live, setLive] = useState("");

  const all = roots.flatMap((r) => [r, ...r.enfants]);
  const editing = mode?.type === "edit" ? all.find((c) => c.id === mode.id) : null;
  const subCount = roots.reduce((n, r) => n + r.enfants.length, 0);
  const siblingsOf = (parentId) => (parentId ? roots.find((r) => r.id === parentId)?.enfants ?? [] : roots);

  const toggle = (id) => setExpanded((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  const move = (parentId, id, toIndex) => {
    const list = siblingsOf(parentId);
    const { item, changes } = computeReorder(list, id, toIndex);
    if (!changes.length) return;
    setLive(`« ${item.nom} » déplacée en position ${toIndex + 1} sur ${list.length}.`);
    reorder.mutate(changes, { onError: () => toast.error("L’ordre n’a pas pu être enregistré. Il a été rétabli.") });
  };

  const save = (values, { setServerError }) => {
    const creating = mode.type === "new";
    const parentRoot = values.parent_id ? roots.find((r) => r.id === Number(values.parent_id)) : null;
    const payload = toCategoryPayload(values, { creating, siblings: parentRoot ? parentRoot.enfants.length : roots.length });
    const done = (msg) => { toast.success(msg); setMode(null); };
    const fail = (e) => setServerError(apiMessage(e, "L’enregistrement a échoué. Vérifiez les informations."));
    if (creating) createCategory.mutate(payload, { onSuccess: () => done(`Catégorie « ${payload.nom} » créée.`), onError: fail });
    else updateCategory.mutate({ id: editing.id, ...payload }, { onSuccess: () => done("Catégorie mise à jour."), onError: fail });
  };

  const confirmDelete = () =>
    deleteCategory.mutate(deleteTarget.id, {
      onSuccess: () => { toast.success(`Catégorie « ${deleteTarget.nom} » supprimée.`); if (mode?.id === deleteTarget.id) setMode(null); setDeleteTarget(null); },
      onError: (e) => setDeleteError(e.response?.status === 409 ? "Suppression impossible : cette catégorie contient des sous-catégories ou des annonces. Déplacez-les d’abord." : apiMessage(e)),
    });

  return (
    <>
      <PageHeader
        title="Catégories"
        subtitle={isPending ? "Chargement…" : `${roots.length} catégorie${roots.length > 1 ? "s" : ""} · ${subCount} sous-catégorie${subCount > 1 ? "s" : ""}. Glissez-déposez pour changer l’ordre d’affichage sur le site.`}
        actions={<Button leadingIcon="add" onClick={() => { setMode({ type: "new" }); setDeleteTarget(null); }}>Nouvelle catégorie</Button>}
      />

      <DataState isPending={isPending} isError={isError} error={error} hasData={Boolean(data)} onRetry={refetch} retrying={isFetching} errorMessage="Impossible de charger les catégories." skeleton={<SkeletonRows count={6} height={52} />}>
        <div className="adm-split">
          <div className="adm-stack">
            <Panel className="adm-card adm-card--flush">
              <CategoryTree roots={roots} expanded={expanded} selectedId={mode?.type === "edit" ? mode.id : null} dangerId={deleteTarget?.id}
                onToggle={toggle} onMove={move} onDragStateChange={setDragging}
                onEdit={(cat, parentId) => { setMode({ type: "edit", id: cat.id }); setDeleteTarget(null); if (parentId) setExpanded((s) => new Set(s).add(parentId)); }}
                onDelete={(cat) => { setDeleteTarget(cat); setDeleteError(""); }} />
            </Panel>
            <p className="adm-note" aria-live="polite">
              <Icon name="info" size={18} />
              {dragging ? "Déplacement en cours : relâchez sur une ligne du même niveau." : live || "Astuce : sélectionnez la poignée et utilisez les flèches haut et bas pour réordonner au clavier."}
            </p>
          </div>

          <aside className="adm-stack adm-split__side">
            {mode && (
              <Panel className="adm-card">
                <CategoryForm key={mode.type === "edit" ? mode.id : "new"} category={editing} roots={roots} onSubmit={save} onCancel={() => setMode(null)} pending={createCategory.isPending || updateCategory.isPending} />
              </Panel>
            )}
            {!mode && !deleteTarget && <Panel className="adm-card"><EmptyState icon="touch_app" title="Sélectionnez une catégorie">Modifiez-la avec le crayon ou créez-en une nouvelle.</EmptyState></Panel>}
            {deleteTarget && (
              <div className="adm-danger-panel" role="alert">
                <Icon name="warning" filled size={22} />
                <div>
                  <p><strong>Supprimer « {deleteTarget.nom} » ?</strong> Cette action est définitive. Seule une catégorie vide (sans sous-catégorie ni annonce) peut être supprimée.</p>
                  {deleteError && <Notice variant="error">{deleteError}</Notice>}
                  <div className="adm-formactions">
                    <Button variant="tertiary" onClick={() => setDeleteTarget(null)} disabled={deleteCategory.isPending}>Garder</Button>
                    <Button variant="danger" onClick={confirmDelete} loading={deleteCategory.isPending} loadingLabel="Suppression…">Supprimer la catégorie</Button>
                  </div>
                </div>
              </div>
            )}
          </aside>
        </div>
      </DataState>
    </>
  );
}

/* ---------- Arbre (glisser-déposer natif + flèches clavier) ---------- */
const isUrl = (v) => typeof v === "string" && /^(https?:|\/)/.test(v);
const CatIcon = ({ value }) => <span className="adm-cat__icon">{isUrl(value) ? <img src={value} alt="" /> : <Icon name={value || "category"} size={22} />}</span>;

function CategoryTree({ roots, expanded, selectedId, dangerId, onToggle, onEdit, onDelete, onMove, onDragStateChange }) {
  const [drag, setDrag] = useState(null); // { id, parentId }
  const [over, setOver] = useState(null);
  const siblingsOf = (parentId) => (parentId ? roots.find((r) => r.id === parentId)?.enfants ?? [] : roots);
  const setDragState = (value) => { setDrag(value); onDragStateChange?.(Boolean(value)); };

  if (roots.length === 0) return <EmptyState icon="category" title="Aucune catégorie">Créez la première catégorie pour organiser les annonces.</EmptyState>;

  const row = (cat, parentId = null) => {
    const isChild = parentId !== null;
    const hasChildren = !isChild && cat.enfants.length > 0;
    return (
      <li key={cat.id} className="adm-cat" data-child={isChild || undefined} data-selected={selectedId === cat.id || undefined} data-danger={dangerId === cat.id || undefined}
        data-over={(over === cat.id && drag?.id !== cat.id) || undefined} data-dragging={drag?.id === cat.id || undefined}
        draggable onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; setDragState({ id: cat.id, parentId }); }}
        onDragEnd={() => { setDragState(null); setOver(null); }}
        onDragOver={(e) => { if (drag && drag.parentId === parentId) { e.preventDefault(); setOver(cat.id); } }}
        onDrop={(e) => { e.preventDefault(); if (drag && drag.parentId === parentId) onMove(parentId, drag.id, siblingsOf(parentId).findIndex((c) => c.id === cat.id)); setDragState(null); setOver(null); }}>
        <button type="button" className="adm-cat__handle" aria-label={`Déplacer « ${cat.nom} » (flèches haut et bas)`}
          onKeyDown={(e) => { if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return; e.preventDefault(); onMove(parentId, cat.id, siblingsOf(parentId).findIndex((c) => c.id === cat.id) + (e.key === "ArrowDown" ? 1 : -1)); }}>
          <Icon name="drag_indicator" size={20} />
        </button>
        {!isChild && (hasChildren
          ? <button type="button" className="adm-cat__chev" aria-expanded={expanded.has(cat.id)} aria-label={`${expanded.has(cat.id) ? "Replier" : "Déplier"} « ${cat.nom} »`} onClick={() => onToggle(cat.id)}><Icon name={expanded.has(cat.id) ? "expand_more" : "chevron_right"} size={22} /></button>
          : <span className="adm-cat__chev" aria-hidden="true" />)}
        <CatIcon value={cat.icone_url} />
        <span className="adm-cat__name">{cat.nom}</span>
        {typeof cat.nb_annonces === "number" && <span className="adm-muted adm-cat__count">{cat.nb_annonces.toLocaleString("fr-FR")} annonces</span>}
        <IconButton icon="edit" variant="ghost" aria-label={`Modifier « ${cat.nom} »`} onClick={() => onEdit(cat, parentId)} />
        <IconButton icon="delete" variant="ghost" className="adm-danger" aria-label={`Supprimer « ${cat.nom} »`} onClick={() => onDelete(cat)} />
      </li>
    );
  };

  return (
    <ul className="adm-cats">
      {roots.map((r) => (
        <li key={r.id} className="adm-cats__group">
          <ul>{row(r)}</ul>
          {expanded.has(r.id) && r.enfants.length > 0 && <ul>{r.enfants.map((c) => row(c, r.id))}</ul>}
        </li>
      ))}
    </ul>
  );
}

/* ---------- Formulaire (react-hook-form + zod) ---------- */
function CategoryForm({ category, roots, onSubmit, onCancel, pending }) {
  const editing = Boolean(category);
  const hasChildren = editing && category.enfants?.length > 0;
  const [serverError, setServerError] = useState("");
  const { register, control, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(categorySchema),
    defaultValues: { nom: category?.nom ?? "", parent_id: category?.parent_id ? String(category.parent_id) : "", icone_url: category?.icone_url ?? "" },
  });
  const parentOptions = [{ value: "", label: "Aucune (catégorie principale)" }, ...roots.filter((r) => r.id !== category?.id).map((r) => ({ value: String(r.id), label: r.nom }))];

  return (
    <form noValidate onSubmit={handleSubmit((values) => { setServerError(""); onSubmit(values, { setServerError }); })} className="adm-stack">
      <h2 className="t-h3">{editing ? `Modifier « ${category.nom} »` : "Nouvelle catégorie"}</h2>
      {serverError && <FormAlert message={serverError} />}
      <Input label="Nom" autoFocus error={errors.nom?.message} {...register("nom")} />
      <Select label="Catégorie parente" options={parentOptions} disabled={hasChildren} {...register("parent_id")}
        hint={hasChildren ? "Cette catégorie contient des sous-catégories : elle reste principale." : "Laissez vide pour une catégorie principale."} />
      <Controller control={control} name="icone_url" render={({ field }) => (
        <fieldset className="adm-iconpick">
          <legend className="ui-label">Icône</legend>
          <div role="radiogroup" aria-label="Icône de la catégorie">
            {CATEGORY_ICONS.map((name) => (
              <button key={name} type="button" role="radio" aria-checked={field.value === name} aria-label={name.replace(/_/g, " ")} onClick={() => field.onChange(name)}><Icon name={name} size={22} /></button>
            ))}
          </div>
        </fieldset>
      )} />
      <Switch disabled className="ui-check--between" label={<span className="switch-label"><strong>Visible sur le site</strong><small>Bientôt disponible</small></span>} />
      <div className="adm-formactions">
        <Button variant="tertiary" onClick={onCancel} disabled={pending}>Annuler</Button>
        <Button type="submit" loading={pending} loadingLabel="Enregistrement…">Enregistrer</Button>
      </div>
    </form>
  );
}