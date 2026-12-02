// src/pages/admin/Moderation.jsx — File des annonces en attente (API : /v1/moderation/annonces)
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Badge, Button, EmptyState, FormAlert, Icon, IconButton, Notice, Pagination, Panel, Textarea, useToast } from "../../components/ui";
import { DataState, Drawer, PageHeader } from "../../components/admin";
import { useDecideListing, useModerationQueue } from "../../hooks/useAdmin";
import { LISTING_CONDITION, PAGE_SIZES, SALE_TYPE } from "../../config/admin";
import { moderationDecisionSchema, toModerationPayload } from "../../schemas/adminSchema";
import { apiMessage } from "../../utils/adminUtils";
import { formatDateShort, formatNumber, timeAgo } from "../../utils/format";
import { formatFcfa } from "../../config/navigation";

const price = (p) => (p === null || p === undefined || p === "" || Number.isNaN(Number(p)) ? "—" : formatFcfa(Number(p)));
const place = (l) => [l.quartier, l.ville].filter(Boolean).join(", ") || "—";

export default function Moderation() {
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const { data, isPending, isError, refetch, isFetching } = useModerationQueue({ page });
  const items = data?.items ?? [];
  const pagination = data?.pagination ?? { page: 1, par_page: PAGE_SIZES.moderation, total: 0, total_pages: 1 };

  const onDone = () => {
    setSelected(null);
    if (items.length === 1 && page > 1) setPage(page - 1); // dernière annonce de la page traitée
  };

  return (
    <>
      <PageHeader title="Modération des annonces"
        subtitle={isPending ? "Chargement…" : `${formatNumber(pagination.total)} annonce${pagination.total > 1 ? "s" : ""} en attente de validation. Chaque décision est enregistrée dans le journal des modérateurs.`} />

      <DataState isPending={isPending} isError={isError} hasData={Boolean(data)} onRetry={refetch} retrying={isFetching}
        errorMessage="Impossible de charger les annonces à modérer. Vérifiez votre connexion ou vos droits d’accès."
        isEmpty={items.length === 0}
        empty={<Panel anchor><EmptyState icon="task_alt" title="Tout est à jour">Aucune annonce n’attend de modération pour le moment.</EmptyState></Panel>}>
        <div className="adm-stack" aria-busy={isFetching || undefined}>
          <QueueTable items={items} onOpen={setSelected} />
          <QueueCards items={items} onOpen={setSelected} />
          <div className="adm-pager">
            <p className="adm-muted">Page {pagination.page} sur {pagination.total_pages}</p>
            <Pagination page={pagination.page} pageCount={pagination.total_pages} onChange={setPage} />
          </div>
        </div>
      </DataState>

      {selected && <ReviewDrawer key={selected.id} listing={selected} onClose={() => setSelected(null)} onDone={onDone} />}
    </>
  );
}

/* ---------- Liste ---------- */
const Thumb = ({ src }) => <span className="adm-thumb">{src ? <img src={src} alt="" loading="lazy" /> : <Icon name="image" size={24} />}</span>;

function QueueTable({ items, onOpen }) {
  return (
    <Panel className="adm-card adm-card--flush adm-only-md">
      <div className="adm-scroll">
        <table className="adm-table">
          <thead><tr><th>Annonce</th><th>Localisation</th><th className="is-num">Prix</th><th>Publiée</th><th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>
            {items.map((l) => (
              <tr key={l.id}>
                <td><div className="adm-listing"><Thumb src={l.images?.[0]} /><div><p className="adm-strong">{l.titre}</p><small className="adm-muted">{l.vendeur_nom || "Vendeur inconnu"}</small></div></div></td>
                <td className="adm-muted">{place(l)}</td>
                <td className="is-num adm-strong adm-nowrap">{price(l.prix)}</td>
                <td className="adm-muted adm-nowrap">{l.date_publication ? timeAgo(l.date_publication) : "—"}</td>
                <td className="is-num"><Button size="sm" variant="secondary" onClick={() => onOpen(l)} aria-label={`Examiner « ${l.titre} »`}>Examiner</Button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

function QueueCards({ items, onOpen }) {
  return (
    <ul className="adm-cards adm-only-xs">
      {items.map((l) => (
        <li key={l.id} className="adm-rowcard">
          <Thumb src={l.images?.[0]} />
          <div className="adm-rowcard__main">
            <p className="adm-strong">{l.titre}</p>
            <small className="adm-muted">{l.vendeur_nom || "Vendeur inconnu"} · {place(l)}</small>
            <div className="adm-rowcard__badges"><Badge tone="gold">{price(l.prix)}</Badge></div>
          </div>
          <IconButton icon="chevron_right" variant="ghost" aria-label={`Examiner « ${l.titre} »`} onClick={() => onOpen(l)} />
        </li>
      ))}
    </ul>
  );
}

/* ---------- Fiche d'examen (valider / rejeter avec motif) ---------- */
function ReviewDrawer({ listing, onClose, onDone }) {
  const toast = useToast();
  const decide = useDecideListing();
  const [rejecting, setRejecting] = useState(false);
  const [serverError, setServerError] = useState("");
  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(moderationDecisionSchema),
    defaultValues: { decision: "rejeter", motif: "" },
  });

  const send = (values) => {
    setServerError("");
    decide.mutate({ id: listing.id, payload: toModerationPayload(values) }, {
      onSuccess: () => {
        toast.success(values.decision === "valider" ? `« ${listing.titre} » est validée et visible sur le site.` : `« ${listing.titre} » a été rejetée. Le vendeur est informé.`);
        onDone();
      },
      onError: (e) => setServerError(e.response?.status === 409 ? "Cette annonce a déjà été traitée par un autre modérateur." : apiMessage(e, "La décision n’a pas pu être enregistrée. Réessayez.")),
    });
  };
  const approve = () => send({ decision: "valider", motif: "" });

  const footer = rejecting ? (
    <>
      <Button variant="tertiary" onClick={() => setRejecting(false)} disabled={decide.isPending}>Retour</Button>
      <Button variant="danger" type="submit" form="reject-form" loading={decide.isPending} loadingLabel="Envoi…">Confirmer le rejet</Button>
    </>
  ) : (
    <>
      <Button variant="secondary" leadingIcon="close" onClick={() => setRejecting(true)} disabled={decide.isPending}>Rejeter</Button>
      <Button leadingIcon="check" onClick={approve} loading={decide.isPending} loadingLabel="Validation…">Valider l’annonce</Button>
    </>
  );

  const images = (listing.images ?? []).slice(0, 4);
  return (
    <Drawer open onClose={decide.isPending ? undefined : onClose} title="Examiner l’annonce" footer={footer}>
      <div className="adm-stack">
        {serverError && <FormAlert message={serverError} />}

        {images.length > 0
          ? <div className="adm-gallery">{images.map((src, i) => <img key={src + i} src={src} alt={`Photo ${i + 1} de l’annonce`} loading="lazy" />)}</div>
          : <Notice variant="warning" icon="image_not_supported">Cette annonce n’a aucune photo.</Notice>}

        <div>
          <h3 className="t-h3">{listing.titre}</h3>
          <p className="adm-price">{price(listing.prix)}</p>
        </div>
        {listing.description && <p className="adm-desc">{listing.description}</p>}

        <dl className="adm-dl">
          <dt>Vendeur</dt><dd>{listing.vendeur_nom || "—"}</dd>
          <dt>Localisation</dt><dd>{place(listing)}</dd>
          <dt>État</dt><dd>{LISTING_CONDITION[listing.etat] ?? "—"}</dd>
          <dt>Type de vente</dt><dd>{SALE_TYPE[listing.type_vente] ?? "—"}</dd>
          <dt>Publiée le</dt><dd>{listing.date_publication ? formatDateShort(listing.date_publication) : "—"}</dd>
        </dl>

        {rejecting ? (
          <form id="reject-form" noValidate className="adm-stack" onSubmit={handleSubmit(send)}>
            <Textarea label="Motif du rejet" rows={4} maxLength={500} autoFocus error={errors.motif?.message}
              hint="Ce message sera communiqué au vendeur pour qu’il puisse corriger son annonce." {...register("motif")} />
          </form>
        ) : (
          <Notice variant="info" icon="info">En validant, l’annonce devient visible sur le site. En rejetant, vous devrez indiquer un motif.</Notice>
        )}
      </div>
    </Drawer>
  );
}
