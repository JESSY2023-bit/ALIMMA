// // // src/pages/admin/Users.jsx — D-021 Gestion des utilisateurs (API réelle : /v1/admin/utilisateurs)
// // import { useMemo, useState } from "react";
// // import { useSearchParams } from "react-router-dom";
// // import { Avatar, Badge, Button, EmptyState, FormAlert, IconButton, Input, Notice, Pagination, Panel, useToast } from "../../components/ui";
// // import { Chip, ConfirmDialog, DataState, Drawer, PageHeader } from "../../components/admin";
// // import { useAuthContext } from "../../hooks/useAuthContext";
// // import { useDebounce } from "../../hooks/useDebounce";
// // import { useAdminUsers, useChangeRole, useToggleSuspend } from "../../hooks/useAdmin";
// // import { PAGE_SIZES, ROLES, roleMeta } from "../../config/admin";
// // import { roleSchema } from "../../schemas/adminSchema";
// // import { apiMessage } from "../../utils/adminUtils";
// // import { formatDateLong, formatNumber, formatPhoneLocal } from "../../utils/format";
// // import { digitsOf } from "../../utils/phone";

// // const WEEK = 7 * 24 * 3600 * 1000;
// // const phone = (tel) => { const l = formatPhoneLocal(digitsOf(tel)); return l ? `+237 ${l}` : "—"; };

// // export default function Users() {
// //   const toast = useToast();
// //   const { user: me } = useAuthContext();
// //   const [params, setParams] = useSearchParams();
// //   const [queryInput, setQueryInput] = useState(params.get("q") ?? "");
// //   const q = useDebounce(queryInput.trim(), 300);
// //   const [role, setRole] = useState("tous");
// //   const [page, setPage] = useState(1);
// //   const [roleTarget, setRoleTarget] = useState(null);
// //   const [newRole, setNewRole] = useState("");
// //   const [roleError, setRoleError] = useState("");
// //   const [suspendTarget, setSuspendTarget] = useState(null);

// //   const { data, isPending, isError, refetch, isFetching } = useAdminUsers({ q });
// //   const all = data ?? [];
// //   const changeRole = useChangeRole();
// //   const toggleSuspend = useToggleSuspend();

// //   const counts = useMemo(() => {
// //     const c = { tous: all.length };
// //     ROLES.forEach((r) => { c[r.value] = all.filter((u) => u.role === r.value).length; });
// //     return c;
// //   }, [all]);
// //   const newThisWeek = useMemo(() => all.filter((u) => Date.now() - new Date(u.date_inscription).getTime() < WEEK).length, [all]);
// //   const rows = useMemo(() => (role === "tous" ? all : all.filter((u) => u.role === role)), [all, role]);
// //   const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZES.users));
// //   const safePage = Math.min(page, pageCount);
// //   const pageRows = rows.slice((safePage - 1) * PAGE_SIZES.users, safePage * PAGE_SIZES.users);

// //   const onSearch = (value) => {
// //     setQueryInput(value);
// //     setPage(1);
// //     const next = new URLSearchParams(params);
// //     if (value.trim()) next.set("q", value.trim()); else next.delete("q");
// //     setParams(next, { replace: true });
// //   };
// //   const resetFilters = () => { onSearch(""); setRole("tous"); };

// //   const openRole = (u) => { setRoleTarget(u); setNewRole(u.role); setRoleError(""); };
// //   const saveRole = () => {
// //     const parsed = roleSchema.safeParse({ role: newRole });
// //     if (!parsed.success) { setRoleError(parsed.error.issues[0].message); return; }
// //     changeRole.mutate({ id: roleTarget.id, role: parsed.data.role }, {
// //       onSuccess: () => { toast.success(`Rôle de ${roleTarget.nom} : ${roleMeta(newRole).label}.`); setRoleTarget(null); },
// //       onError: (e) => setRoleError(apiMessage(e, "Le rôle n’a pas pu être modifié. Réessayez.")),
// //     });
// //   };
// //   const confirmSuspend = () => {
// //     const u = suspendTarget;
// //     const nextActive = u.est_actif === false;
// //     toggleSuspend.mutate({ id: u.id, nextActive }, {
// //       onSuccess: () => { toast.success(nextActive ? `Compte de ${u.nom} réactivé.` : `Compte de ${u.nom} suspendu.`); setSuspendTarget(null); },
// //       onError: (e) => { toast.error(apiMessage(e)); setSuspendTarget(null); },
// //     });
// //   };

// //   const rowProps = { selfId: me?.id, onChangeRole: openRole, onToggleSuspend: setSuspendTarget };
// //   const reactivating = suspendTarget?.est_actif === false;

// //   return (
// //     <>
// //       <PageHeader title="Utilisateurs" subtitle={isPending ? "Chargement…" : `${formatNumber(counts.tous)} compte${counts.tous > 1 ? "s" : ""} · ${formatNumber(newThisWeek)} nouveau${newThisWeek > 1 ? "x" : ""} cette semaine`} />

// //       <Panel className="adm-card adm-filters">
// //         <Input type="search" leadingIcon="search" placeholder="Nom, téléphone ou email…" aria-label="Rechercher un utilisateur" value={queryInput} onChange={(e) => onSearch(e.target.value)} />
// //         <div className="adm-chips" role="group" aria-label="Filtrer par rôle">
// //           <Chip active={role === "tous"} count={formatNumber(counts.tous)} onClick={() => { setRole("tous"); setPage(1); }}>Tous</Chip>
// //           {ROLES.map((r) => <Chip key={r.value} active={role === r.value} count={formatNumber(counts[r.value] ?? 0)} onClick={() => { setRole(r.value); setPage(1); }}>{r.plural}</Chip>)}
// //         </div>
// //       </Panel>

// //       <DataState isPending={isPending} isError={isError} hasData={Boolean(data)} onRetry={refetch} retrying={isFetching}
// //         errorMessage="Impossible de charger les utilisateurs. Vérifiez votre connexion ou vos droits d’accès."
// //         isEmpty={rows.length === 0}
// //         empty={<Panel anchor><EmptyState icon="person_search" title="Aucun compte trouvé" action={<Button variant="secondary" onClick={resetFilters}>Réinitialiser les filtres</Button>}>Aucun utilisateur ne correspond à votre recherche.</EmptyState></Panel>}>
// //         <UsersTable users={pageRows} selectedId={roleTarget?.id} {...rowProps} />
// //         <UserCards users={pageRows} {...rowProps} />
// //         <div className="adm-pager">
// //           <p className="adm-muted">{(safePage - 1) * PAGE_SIZES.users + 1}–{Math.min(safePage * PAGE_SIZES.users, rows.length)} sur {formatNumber(rows.length)}</p>
// //           <Pagination page={safePage} pageCount={pageCount} onChange={setPage} />
// //         </div>
// //       </DataState>

// //       {/* Panneau « Changer le rôle » */}
// //       <Drawer open={Boolean(roleTarget)} onClose={() => setRoleTarget(null)} title="Changer le rôle"
// //         footer={<><Button variant="tertiary" onClick={() => setRoleTarget(null)} disabled={changeRole.isPending}>Annuler</Button>
// //           <Button onClick={saveRole} loading={changeRole.isPending} loadingLabel="Enregistrement…" disabled={!roleTarget || newRole === roleTarget.role}>Enregistrer le rôle</Button></>}>
// //         {roleTarget && (
// //           <div className="adm-stack">
// //             <div className="adm-user adm-user--lg">
// //               <Avatar size="l" name={roleTarget.nom} />
// //               <div><p className="t-h4">{roleTarget.nom}</p><small className="adm-muted">{roleTarget.telephone} · inscrit le {formatDateLong(roleTarget.date_inscription)}</small></div>
// //             </div>
// //             {roleError && <FormAlert message={roleError} />}
// //             <fieldset className="adm-roles">
// //               <legend className="ui-label">Nouveau rôle</legend>
// //               {ROLES.map((r) => (
// //                 <label key={r.value} className="adm-role" data-checked={newRole === r.value || undefined}>
// //                   <input type="radio" name="role" value={r.value} checked={newRole === r.value} onChange={() => setNewRole(r.value)} />
// //                   <span className="adm-role__dot" aria-hidden="true" />
// //                   <span className="adm-role__text"><strong>{r.label}</strong><small>{r.desc}</small></span>
// //                   <code>{r.value}</code>
// //                 </label>
// //               ))}
// //             </fieldset>
// //             <Notice variant="info" icon="info">
// //               {newRole === "vendeur_pro"
// //                 ? `${roleTarget.nom.split(" ")[0]} pourra personnaliser sa boutique et créer des codes promo. Ses anciens profils sont conservés.`
// //                 : "Le changement de rôle est immédiat. Les anciens profils de l’utilisateur sont conservés pour préserver l’historique."}
// //             </Notice>
// //           </div>
// //         )}
// //       </Drawer>

// //       {/* Confirmation suspension / réactivation */}
// //       <ConfirmDialog open={Boolean(suspendTarget)} tone={reactivating ? "primary" : "danger"} pending={toggleSuspend.isPending}
// //         title={reactivating ? `Réactiver le compte de ${suspendTarget?.nom} ?` : `Suspendre le compte de ${suspendTarget?.nom} ?`}
// //         confirmLabel={reactivating ? "Réactiver le compte" : "Suspendre le compte"} onConfirm={confirmSuspend} onCancel={() => setSuspendTarget(null)}>
// //         {reactivating ? "Cette personne pourra de nouveau se connecter et utiliser ALIMMA." : "Cette personne ne pourra plus se connecter et ses sessions actives seront fermées. L’action est journalisée et réversible."}
// //       </ConfirmDialog>
// //     </>
// //   );
// // }

// // /* ---------- Blocs de la page ---------- */
// // const RoleBadge = ({ role }) => <Badge tone={roleMeta(role).tone}>{roleMeta(role).short}</Badge>;
// // const StatusBadge = ({ active }) => (active === false ? <Badge tone="error" icon="block">Suspendu</Badge> : <Badge tone="success">Actif</Badge>);

// // function RowActions({ user, selfId, onChangeRole, onToggleSuspend }) {
// //   const self = selfId === user.id;
// //   const suspended = user.est_actif === false;
// //   return (
// //     <div className="adm-actions">
// //       <IconButton icon="manage_accounts" variant="ghost" aria-label={`Changer le rôle de ${user.nom}`} title="Changer le rôle" disabled={self} onClick={() => onChangeRole(user)} />
// //       <IconButton icon={suspended ? "lock_open" : "block"} variant="ghost" aria-label={`${suspended ? "Réactiver" : "Suspendre"} le compte de ${user.nom}`} title={suspended ? "Réactiver" : "Suspendre"} disabled={self} onClick={() => onToggleSuspend(user)} />
// //     </div>
// //   );
// // }

// // function UsersTable({ users, selectedId, ...rowProps }) {
// //   return (
// //     <Panel className="adm-card adm-card--flush adm-only-lg">
// //       <table className="adm-table">
// //         <thead><tr><th>Utilisateur</th><th>Téléphone</th><th>Rôle</th><th>Statut</th><th>Inscrit le</th><th><span className="sr-only">Actions</span></th></tr></thead>
// //         <tbody>
// //           {users.map((u) => (
// //             <tr key={u.id} data-selected={selectedId === u.id || undefined} data-suspended={u.est_actif === false || undefined}>
// //               <td><div className="adm-user"><Avatar size="s" name={u.nom} /><div><p className="adm-strong">{u.nom}</p><small className="adm-muted">{u.email || "—"}</small></div></div></td>
// //               <td>{phone(u.telephone)}</td>
// //               <td><RoleBadge role={u.role} /></td>
// //               <td><StatusBadge active={u.est_actif} /></td>
// //               <td className="adm-muted">{formatDateLong(u.date_inscription) || "—"}</td>
// //               <td className="is-num"><RowActions user={u} {...rowProps} /></td>
// //             </tr>
// //           ))}
// //         </tbody>
// //       </table>
// //     </Panel>
// //   );
// // }

// // function UserCards({ users, ...rowProps }) {
// //   return (
// //     <ul className="adm-cards adm-only-sm">
// //       {users.map((u) => (
// //         <li key={u.id} className="adm-rowcard">
// //           <Avatar size="m" name={u.nom} />
// //           <div className="adm-rowcard__main">
// //             <p className="adm-strong">{u.nom}</p>
// //             <small className="adm-muted">{u.email || u.telephone || "—"}</small>
// //             <div className="adm-rowcard__badges"><RoleBadge role={u.role} /><StatusBadge active={u.est_actif} /></div>
// //           </div>
// //           <RowActions user={u} {...rowProps} />
// //         </li>
// //       ))}
// //     </ul>
// //   );
// // }


// // src/pages/admin/Users.jsx — D-021 Gestion des utilisateurs (API réelle : /v1/admin/utilisateurs)
// import { useMemo, useState } from "react";
// import { useSearchParams } from "react-router-dom";
// import { Avatar, Badge, Button, EmptyState, FormAlert, IconButton, Input, Notice, Pagination, Panel, useToast } from "../../components/ui";
// import { Chip, ConfirmDialog, DataState, Drawer, PageHeader } from "../../components/admin";
// import { useAuthContext } from "../../hooks/useAuthContext";
// import { useDebounce } from "../../hooks/useDebounce";
// import { useAdminUsers, useChangeRole, useToggleSuspend } from "../../hooks/useAdmin";
// import { PAGE_SIZES, ROLES, roleMeta } from "../../config/admin";
// import { roleSchema } from "../../schemas/adminSchema";
// import { apiMessage } from "../../utils/adminUtils";
// import { formatDateLong, formatNumber, formatPhoneLocal } from "../../utils/format";
// import { digitsOf } from "../../utils/phone";

// const WEEK = 7 * 24 * 3600 * 1000;
// const phone = (tel) => { const l = formatPhoneLocal(digitsOf(tel)); return l ? `+237 ${l}` : "—"; };

// export default function Users() {
//   const toast = useToast();
//   const { user: me } = useAuthContext();
//   const [params, setParams] = useSearchParams();
//   const [queryInput, setQueryInput] = useState(params.get("q") ?? "");
//   const q = useDebounce(queryInput.trim(), 300);
//   const [role, setRole] = useState("tous");
//   const [page, setPage] = useState(1);
//   const [roleTarget, setRoleTarget] = useState(null);
//   const [newRole, setNewRole] = useState("");
//   const [roleError, setRoleError] = useState("");
//   const [suspendTarget, setSuspendTarget] = useState(null);

//   const { data, isPending, isError, error, refetch, isFetching } = useAdminUsers({ q });
//   const all = data ?? [];
//   const changeRole = useChangeRole();
//   const toggleSuspend = useToggleSuspend();

//   const counts = useMemo(() => {
//     const c = { tous: all.length };
//     ROLES.forEach((r) => { c[r.value] = all.filter((u) => u.role === r.value).length; });
//     return c;
//   }, [all]);
//   const newThisWeek = useMemo(() => all.filter((u) => Date.now() - new Date(u.date_inscription).getTime() < WEEK).length, [all]);
//   const rows = useMemo(() => (role === "tous" ? all : all.filter((u) => u.role === role)), [all, role]);
//   const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZES.users));
//   const safePage = Math.min(page, pageCount);
//   const pageRows = rows.slice((safePage - 1) * PAGE_SIZES.users, safePage * PAGE_SIZES.users);

//   const onSearch = (value) => {
//     setQueryInput(value);
//     setPage(1);
//     const next = new URLSearchParams(params);
//     if (value.trim()) next.set("q", value.trim()); else next.delete("q");
//     setParams(next, { replace: true });
//   };
//   const resetFilters = () => { onSearch(""); setRole("tous"); };

//   const openRole = (u) => { setRoleTarget(u); setNewRole(u.role); setRoleError(""); };
//   const saveRole = () => {
//     const parsed = roleSchema.safeParse({ role: newRole });
//     if (!parsed.success) { setRoleError(parsed.error.issues[0].message); return; }
//     changeRole.mutate({ id: roleTarget.id, role: parsed.data.role }, {
//       onSuccess: () => { toast.success(`Rôle de ${roleTarget.nom} : ${roleMeta(newRole).label}.`); setRoleTarget(null); },
//       onError: (e) => setRoleError(apiMessage(e, "Le rôle n’a pas pu être modifié. Réessayez.")),
//     });
//   };
//   const confirmSuspend = () => {
//     const u = suspendTarget;
//     const nextActive = u.est_actif === false;
//     toggleSuspend.mutate({ id: u.id, nextActive }, {
//       onSuccess: () => { toast.success(nextActive ? `Compte de ${u.nom} réactivé.` : `Compte de ${u.nom} suspendu.`); setSuspendTarget(null); },
//       onError: (e) => { toast.error(apiMessage(e)); setSuspendTarget(null); },
//     });
//   };

//   const rowProps = { selfId: me?.id, onChangeRole: openRole, onToggleSuspend: setSuspendTarget };
//   const reactivating = suspendTarget?.est_actif === false;

//   return (
//     <>
//       <PageHeader title="Utilisateurs" subtitle={isPending ? "Chargement…" : `${formatNumber(counts.tous)} compte${counts.tous > 1 ? "s" : ""} · ${formatNumber(newThisWeek)} nouveau${newThisWeek > 1 ? "x" : ""} cette semaine`} />

//       <Panel className="adm-card adm-filters">
//         <Input type="search" leadingIcon="search" placeholder="Nom, téléphone ou email…" aria-label="Rechercher un utilisateur" value={queryInput} onChange={(e) => onSearch(e.target.value)} />
//         <div className="adm-chips" role="group" aria-label="Filtrer par rôle">
//           <Chip active={role === "tous"} count={formatNumber(counts.tous)} onClick={() => { setRole("tous"); setPage(1); }}>Tous</Chip>
//           {ROLES.map((r) => <Chip key={r.value} active={role === r.value} count={formatNumber(counts[r.value] ?? 0)} onClick={() => { setRole(r.value); setPage(1); }}>{r.plural}</Chip>)}
//         </div>
//       </Panel>

//       <DataState isPending={isPending} isError={isError} error={error} hasData={Boolean(data)} onRetry={refetch} retrying={isFetching}
//         errorMessage="Impossible de charger les utilisateurs. Vérifiez votre connexion ou vos droits d’accès."
//         isEmpty={rows.length === 0}
//         empty={<Panel anchor><EmptyState icon="person_search" title="Aucun compte trouvé" action={<Button variant="secondary" onClick={resetFilters}>Réinitialiser les filtres</Button>}>Aucun utilisateur ne correspond à votre recherche.</EmptyState></Panel>}>
//         <UsersTable users={pageRows} selectedId={roleTarget?.id} {...rowProps} />
//         <UserCards users={pageRows} {...rowProps} />
//         <div className="adm-pager">
//           <p className="adm-muted">{(safePage - 1) * PAGE_SIZES.users + 1}–{Math.min(safePage * PAGE_SIZES.users, rows.length)} sur {formatNumber(rows.length)}</p>
//           <Pagination page={safePage} pageCount={pageCount} onChange={setPage} />
//         </div>
//       </DataState>

//       {/* Panneau « Changer le rôle » */}
//       <Drawer open={Boolean(roleTarget)} onClose={() => setRoleTarget(null)} title="Changer le rôle"
//         footer={<><Button variant="tertiary" onClick={() => setRoleTarget(null)} disabled={changeRole.isPending}>Annuler</Button>
//           <Button onClick={saveRole} loading={changeRole.isPending} loadingLabel="Enregistrement…" disabled={!roleTarget || newRole === roleTarget.role}>Enregistrer le rôle</Button></>}>
//         {roleTarget && (
//           <div className="adm-stack">
//             <div className="adm-user adm-user--lg">
//               <Avatar size="l" name={roleTarget.nom} />
//               <div><p className="t-h4">{roleTarget.nom}</p><small className="adm-muted">{roleTarget.telephone} · inscrit le {formatDateLong(roleTarget.date_inscription)}</small></div>
//             </div>
//             {roleError && <FormAlert message={roleError} />}
//             <fieldset className="adm-roles">
//               <legend className="ui-label">Nouveau rôle</legend>
//               {ROLES.map((r) => (
//                 <label key={r.value} className="adm-role" data-checked={newRole === r.value || undefined}>
//                   <input type="radio" name="role" value={r.value} checked={newRole === r.value} onChange={() => setNewRole(r.value)} />
//                   <span className="adm-role__dot" aria-hidden="true" />
//                   <span className="adm-role__text"><strong>{r.label}</strong><small>{r.desc}</small></span>
//                   <code>{r.value}</code>
//                 </label>
//               ))}
//             </fieldset>
//             <Notice variant="info" icon="info">
//               {newRole === "vendeur_pro"
//                 ? `${roleTarget.nom.split(" ")[0]} pourra personnaliser sa boutique et créer des codes promo. Ses anciens profils sont conservés.`
//                 : "Le changement de rôle est immédiat. Les anciens profils de l’utilisateur sont conservés pour préserver l’historique."}
//             </Notice>
//           </div>
//         )}
//       </Drawer>

//       {/* Confirmation suspension / réactivation */}
//       <ConfirmDialog open={Boolean(suspendTarget)} tone={reactivating ? "primary" : "danger"} pending={toggleSuspend.isPending}
//         title={reactivating ? `Réactiver le compte de ${suspendTarget?.nom} ?` : `Suspendre le compte de ${suspendTarget?.nom} ?`}
//         confirmLabel={reactivating ? "Réactiver le compte" : "Suspendre le compte"} onConfirm={confirmSuspend} onCancel={() => setSuspendTarget(null)}>
//         {reactivating ? "Cette personne pourra de nouveau se connecter et utiliser ALIMMA." : "Cette personne ne pourra plus se connecter et ses sessions actives seront fermées. L’action est journalisée et réversible."}
//       </ConfirmDialog>
//     </>
//   );
// }

// /* ---------- Blocs de la page ---------- */
// const RoleBadge = ({ role }) => <Badge tone={roleMeta(role).tone}>{roleMeta(role).short}</Badge>;
// const StatusBadge = ({ active }) => (active === false ? <Badge tone="error" icon="block">Suspendu</Badge> : <Badge tone="success">Actif</Badge>);

// function RowActions({ user, selfId, onChangeRole, onToggleSuspend }) {
//   const self = selfId === user.id;
//   const suspended = user.est_actif === false;
//   return (
//     <div className="adm-actions">
//       <IconButton icon="manage_accounts" variant="ghost" aria-label={`Changer le rôle de ${user.nom}`} title="Changer le rôle" disabled={self} onClick={() => onChangeRole(user)} />
//       <IconButton icon={suspended ? "lock_open" : "block"} variant="ghost" aria-label={`${suspended ? "Réactiver" : "Suspendre"} le compte de ${user.nom}`} title={suspended ? "Réactiver" : "Suspendre"} disabled={self} onClick={() => onToggleSuspend(user)} />
//     </div>
//   );
// }

// function UsersTable({ users, selectedId, ...rowProps }) {
//   return (
//     <Panel className="adm-card adm-card--flush adm-only-lg">
//       <table className="adm-table">
//         <thead><tr><th>Utilisateur</th><th>Téléphone</th><th>Rôle</th><th>Statut</th><th>Inscrit le</th><th><span className="sr-only">Actions</span></th></tr></thead>
//         <tbody>
//           {users.map((u) => (
//             <tr key={u.id} data-selected={selectedId === u.id || undefined} data-suspended={u.est_actif === false || undefined}>
//               <td><div className="adm-user"><Avatar size="s" name={u.nom} /><div><p className="adm-strong">{u.nom}</p><small className="adm-muted">{u.email || "—"}</small></div></div></td>
//               <td>{phone(u.telephone)}</td>
//               <td><RoleBadge role={u.role} /></td>
//               <td><StatusBadge active={u.est_actif} /></td>
//               <td className="adm-muted">{formatDateLong(u.date_inscription) || "—"}</td>
//               <td className="is-num"><RowActions user={u} {...rowProps} /></td>
//             </tr>
//           ))}
//         </tbody>
//       </table>
//     </Panel>
//   );
// }

// function UserCards({ users, ...rowProps }) {
//   return (
//     <ul className="adm-cards adm-only-sm">
//       {users.map((u) => (
//         <li key={u.id} className="adm-rowcard">
//           <Avatar size="m" name={u.nom} />
//           <div className="adm-rowcard__main">
//             <p className="adm-strong">{u.nom}</p>
//             <small className="adm-muted">{u.email || u.telephone || "—"}</small>
//             <div className="adm-rowcard__badges"><RoleBadge role={u.role} /><StatusBadge active={u.est_actif} /></div>
//           </div>
//           <RowActions user={u} {...rowProps} />
//         </li>
//       ))}
//     </ul>
//   );
// }

// src/pages/admin/Users.jsx — D-021 Gestion des utilisateurs (API réelle : /v1/admin/utilisateurs)
import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Avatar, Badge, Button, EmptyState, FormAlert, IconButton, Input, Notice, Pagination, Panel, useToast } from "../../components/ui";
import { Chip, ConfirmDialog, DataState, Drawer, PageHeader } from "../../components/admin";
import { useAuthContext } from "../../hooks/useAuthContext";
import { useDebounce } from "../../hooks/useDebounce";
import { useAdminUsers, useChangeRole, useToggleSuspend } from "../../hooks/useAdmin";
import { PAGE_SIZES, ROLES, roleMeta } from "../../config/admin";
import { roleSchema } from "../../schemas/adminSchema";
import { apiMessage } from "../../utils/adminUtils";
import { formatDateLong, formatNumber, formatPhoneLocal } from "../../utils/format";
import { digitsOf } from "../../utils/phone";

const phone = (tel) => { const l = formatPhoneLocal(digitsOf(tel)); return l ? `+237 ${l}` : "—"; };

export default function Users() {
  const toast = useToast();
  const { user: me } = useAuthContext();
  const [params, setParams] = useSearchParams();
  const [queryInput, setQueryInput] = useState(params.get("q") ?? "");
  const q = useDebounce(queryInput.trim(), 300);
  const [role, setRole] = useState("tous");
  const [page, setPage] = useState(1);
  const [roleTarget, setRoleTarget] = useState(null);
  const [newRole, setNewRole] = useState("");
  const [roleError, setRoleError] = useState("");
  const [suspendTarget, setSuspendTarget] = useState(null);
  const [now] = useState(() => Date.now());

  const { data, isPending, isError, error, refetch, isFetching } = useAdminUsers({ q });

  // ✅ 1. Référence stable : évite de recréer [] à chaque render
  const all = useMemo(() => data ?? [], [data]);

  const changeRole = useChangeRole();
  const toggleSuspend = useToggleSuspend();

  const counts = useMemo(() => {
    const c = { tous: all.length };
    ROLES.forEach((r) => { c[r.value] = all.filter((u) => u.role === r.value).length; });
    return c;
  }, [all]);

  // ✅ 2. "Maintenant" capturé une seule fois au montage (render reste pur)
  const [now] = useState(() => Date.now());
  const newThisWeek = useMemo(
    () => all.filter((u) => now - new Date(u.date_inscription).getTime() < WEEK).length,
    [all, now],
  );

  const rows = useMemo(() => (role === "tous" ? all : all.filter((u) => u.role === role)), [all, role]);
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZES.users));
  const safePage = Math.min(page, pageCount);
  const pageRows = rows.slice((safePage - 1) * PAGE_SIZES.users, safePage * PAGE_SIZES.users);

  const onSearch = (value) => {
    setQueryInput(value);
    setPage(1);
    const next = new URLSearchParams(params);
    if (value.trim()) next.set("q", value.trim()); else next.delete("q");
    setParams(next, { replace: true });
  };
  const resetFilters = () => { onSearch(""); setRole("tous"); };

  const openRole = (u) => { setRoleTarget(u); setNewRole(u.role); setRoleError(""); };
  const saveRole = () => {
    const parsed = roleSchema.safeParse({ role: newRole });
    if (!parsed.success) { setRoleError(parsed.error.issues[0].message); return; }
    changeRole.mutate({ id: roleTarget.id, role: parsed.data.role }, {
      onSuccess: () => { toast.success(`Rôle de ${roleTarget.nom} : ${roleMeta(newRole).label}.`); setRoleTarget(null); },
      onError: (e) => setRoleError(apiMessage(e, "Le rôle n’a pas pu être modifié. Réessayez.")),
    });
  };
  const confirmSuspend = () => {
    const u = suspendTarget;
    const nextActive = u.est_actif === false;
    toggleSuspend.mutate({ id: u.id, nextActive }, {
      onSuccess: () => { toast.success(nextActive ? `Compte de ${u.nom} réactivé.` : `Compte de ${u.nom} suspendu.`); setSuspendTarget(null); },
      onError: (e) => { toast.error(apiMessage(e)); setSuspendTarget(null); },
    });
  };

  const rowProps = { selfId: me?.id, onChangeRole: openRole, onToggleSuspend: setSuspendTarget };
  const reactivating = suspendTarget?.est_actif === false;

  return (
    <>
      <PageHeader title="Utilisateurs" subtitle={isPending ? "Chargement…" : `${formatNumber(counts.tous)} compte${counts.tous > 1 ? "s" : ""} · ${formatNumber(newThisWeek)} nouveau${newThisWeek > 1 ? "x" : ""} cette semaine`} />

      <Panel className="adm-card adm-filters">
        <Input type="search" leadingIcon="search" placeholder="Nom, téléphone ou email…" aria-label="Rechercher un utilisateur" value={queryInput} onChange={(e) => onSearch(e.target.value)} />
        <div className="adm-chips" role="group" aria-label="Filtrer par rôle">
          <Chip active={role === "tous"} count={formatNumber(counts.tous)} onClick={() => { setRole("tous"); setPage(1); }}>Tous</Chip>
          {ROLES.map((r) => <Chip key={r.value} active={role === r.value} count={formatNumber(counts[r.value] ?? 0)} onClick={() => { setRole(r.value); setPage(1); }}>{r.plural}</Chip>)}
        </div>
      </Panel>

      <DataState isPending={isPending} isError={isError} error={error} hasData={Boolean(data)} onRetry={refetch} retrying={isFetching}
        errorMessage="Impossible de charger les utilisateurs. Vérifiez votre connexion ou vos droits d’accès."
        isEmpty={rows.length === 0}
        empty={<Panel anchor><EmptyState icon="person_search" title="Aucun compte trouvé" action={<Button variant="secondary" onClick={resetFilters}>Réinitialiser les filtres</Button>}>Aucun utilisateur ne correspond à votre recherche.</EmptyState></Panel>}>
        <UsersTable users={pageRows} selectedId={roleTarget?.id} {...rowProps} />
        <UserCards users={pageRows} {...rowProps} />
        <div className="adm-pager">
          <p className="adm-muted">{(safePage - 1) * PAGE_SIZES.users + 1}–{Math.min(safePage * PAGE_SIZES.users, rows.length)} sur {formatNumber(rows.length)}</p>
          <Pagination page={safePage} pageCount={pageCount} onChange={setPage} />
        </div>
      </DataState>

      {/* Panneau « Changer le rôle » */}
      <Drawer open={Boolean(roleTarget)} onClose={() => setRoleTarget(null)} title="Changer le rôle"
        footer={<><Button variant="tertiary" onClick={() => setRoleTarget(null)} disabled={changeRole.isPending}>Annuler</Button>
          <Button onClick={saveRole} loading={changeRole.isPending} loadingLabel="Enregistrement…" disabled={!roleTarget || newRole === roleTarget.role}>Enregistrer le rôle</Button></>}>
        {roleTarget && (
          <div className="adm-stack">
            <div className="adm-user adm-user--lg">
              <Avatar size="l" name={roleTarget.nom} />
              <div><p className="t-h4">{roleTarget.nom}</p><small className="adm-muted">{roleTarget.telephone} · inscrit le {formatDateLong(roleTarget.date_inscription)}</small></div>
            </div>
            {roleError && <FormAlert message={roleError} />}
            <fieldset className="adm-roles">
              <legend className="ui-label">Nouveau rôle</legend>
              {ROLES.map((r) => (
                <label key={r.value} className="adm-role" data-checked={newRole === r.value || undefined}>
                  <input type="radio" name="role" value={r.value} checked={newRole === r.value} onChange={() => setNewRole(r.value)} />
                  <span className="adm-role__dot" aria-hidden="true" />
                  <span className="adm-role__text"><strong>{r.label}</strong><small>{r.desc}</small></span>
                  <code>{r.value}</code>
                </label>
              ))}
            </fieldset>
            <Notice variant="info" icon="info">
              {newRole === "vendeur_pro"
                ? `${roleTarget.nom.split(" ")[0]} pourra personnaliser sa boutique et créer des codes promo. Ses anciens profils sont conservés.`
                : "Le changement de rôle est immédiat. Les anciens profils de l’utilisateur sont conservés pour préserver l’historique."}
            </Notice>
          </div>
        )}
      </Drawer>

      {/* Confirmation suspension / réactivation */}
      <ConfirmDialog open={Boolean(suspendTarget)} tone={reactivating ? "primary" : "danger"} pending={toggleSuspend.isPending}
        title={reactivating ? `Réactiver le compte de ${suspendTarget?.nom} ?` : `Suspendre le compte de ${suspendTarget?.nom} ?`}
        confirmLabel={reactivating ? "Réactiver le compte" : "Suspendre le compte"} onConfirm={confirmSuspend} onCancel={() => setSuspendTarget(null)}>
        {reactivating ? "Cette personne pourra de nouveau se connecter et utiliser ALIMMA." : "Cette personne ne pourra plus se connecter et ses sessions actives seront fermées. L’action est journalisée et réversible."}
      </ConfirmDialog>
    </>
  );
}

/* ---------- Blocs de la page ---------- */
const RoleBadge = ({ role }) => <Badge tone={roleMeta(role).tone}>{roleMeta(role).short}</Badge>;
const StatusBadge = ({ active }) => (active === false ? <Badge tone="error" icon="block">Suspendu</Badge> : <Badge tone="success">Actif</Badge>);

function RowActions({ user, selfId, onChangeRole, onToggleSuspend }) {
  const self = selfId === user.id;
  const suspended = user.est_actif === false;
  return (
    <div className="adm-actions">
      <IconButton icon="manage_accounts" variant="ghost" aria-label={`Changer le rôle de ${user.nom}`} title="Changer le rôle" disabled={self} onClick={() => onChangeRole(user)} />
      <IconButton icon={suspended ? "lock_open" : "block"} variant="ghost" aria-label={`${suspended ? "Réactiver" : "Suspendre"} le compte de ${user.nom}`} title={suspended ? "Réactiver" : "Suspendre"} disabled={self} onClick={() => onToggleSuspend(user)} />
    </div>
  );
}

function UsersTable({ users, selectedId, ...rowProps }) {
  return (
    <Panel className="adm-card adm-card--flush adm-only-lg">
      <table className="adm-table">
        <thead><tr><th>Utilisateur</th><th>Téléphone</th><th>Rôle</th><th>Statut</th><th>Inscrit le</th><th><span className="sr-only">Actions</span></th></tr></thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id} data-selected={selectedId === u.id || undefined} data-suspended={u.est_actif === false || undefined}>
              <td><div className="adm-user"><Avatar size="s" name={u.nom} /><div><p className="adm-strong">{u.nom}</p><small className="adm-muted">{u.email || "—"}</small></div></div></td>
              <td>{phone(u.telephone)}</td>
              <td><RoleBadge role={u.role} /></td>
              <td><StatusBadge active={u.est_actif} /></td>
              <td className="adm-muted">{formatDateLong(u.date_inscription) || "—"}</td>
              <td className="is-num"><RowActions user={u} {...rowProps} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </Panel>
  );
}

function UserCards({ users, ...rowProps }) {
  return (
    <ul className="adm-cards adm-only-sm">
      {users.map((u) => (
        <li key={u.id} className="adm-rowcard">
          <Avatar size="m" name={u.nom} />
          <div className="adm-rowcard__main">
            <p className="adm-strong">{u.nom}</p>
            <small className="adm-muted">{u.email || u.telephone || "—"}</small>
            <div className="adm-rowcard__badges"><RoleBadge role={u.role} /><StatusBadge active={u.est_actif} /></div>
          </div>
          <RowActions user={u} {...rowProps} />
        </li>
      ))}
    </ul>
  );
}