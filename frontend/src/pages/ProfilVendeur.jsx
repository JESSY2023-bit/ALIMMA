// src/pages/ProfilVendeur.jsx — Profil public vendeur (maquette D-015) : /vendeurs/:id.
// Affiché : identité, note, ancienneté, avis des acheteurs, « Signaler ce vendeur ».
// Pas encore affiché (écarts dans FRONTEND_ECARTS.md) : liste des annonces du vendeur
// (GET /annonces n'a pas de filtre vendeur), « Suivre » (état non exposé), compteurs de
// ventes et d'abonnés, badges « vérifié » (vérification reportée après le financement).
import { Link, useParams } from 'react-router-dom';
import { Avatar, Breadcrumb, Button, Icon, Rating, Stars } from '../components/ui';
import SignalerAnnonce from '../components/annonce/SignalerAnnonce';
import { useAvisVendeur, useProfilPublic } from '../hooks/useProfilVendeur';
import { formatDateShort } from '../utils/format';

const moisAnnee = (date) => (date ? new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(new Date(date)) : '');

function ProfilIndisponible() {
  return (
    <div className="site-wrap vendeur">
      <section className="panel vendeur__vide">
        <span className="vendeur__vide-icone"><Icon name="storefront" size={40} /></span>
        <h1>Ce profil n’est pas encore visible</h1>
        <p>Ce vendeur n’a pas d’annonce en ligne pour le moment. Son profil public apparaîtra dès sa première annonce publiée.</p>
        <div className="vendeur__vide-actions">
          <Link to="/" className="ui-btn ui-btn--primary">Voir les annonces récentes</Link>
          <Link to="/recherche" className="ui-btn ui-btn--secondary">Rechercher un article</Link>
        </div>
      </section>
    </div>
  );
}

function Avis({ avis }) {
  return (
    <li className="vendeur__avis">
      <div className="vendeur__avis-tete">
        <Avatar name={avis.auteur_nom} size="s" />
        <div>
          <strong>{avis.auteur_nom}</strong>
          <small>{formatDateShort(avis.created_at)} · achat sur ALIMMA</small>
        </div>
        <Stars value={avis.note} size={16} />
      </div>
      {avis.commentaire && <p>{avis.commentaire}</p>}
    </li>
  );
}

export default function ProfilVendeur() {
  const { id } = useParams();
  const profil = useProfilPublic(id);
  const avis = useAvisVendeur(id);

  if (profil.isLoading) {
    return <div className="site-wrap vendeur"><div className="panel vendeur__carte"><div className="skeleton" style={{ height: 120 }} /></div></div>;
  }
  if (profil.error?.response?.status === 404) return <ProfilIndisponible />;
  if (profil.isError) {
    return (
      <div className="site-wrap vendeur">
        <section className="panel vendeur__vide" role="alert">
          <h1>Impossible de charger ce profil</h1>
          <p>Vérifiez votre connexion puis réessayez.</p>
          <Button onClick={() => profil.refetch()} loading={profil.isFetching}>Réessayer</Button>
        </section>
      </div>
    );
  }

  const v = profil.data;
  const note = Number(v.note_moyenne) || 0;
  const listeAvis = avis.data?.pages.flatMap((p) => p.results) ?? [];

  return (
    <div className="vendeur">
      <div className="vendeur__bandeau">
        <div className="site-wrap">
          <Breadcrumb items={[{ label: 'Accueil', to: '/' }, { label: 'Vendeurs' }, { label: v.nom }]} />
        </div>
      </div>

      <div className="site-wrap vendeur__corps">
        <section className="panel vendeur__carte" aria-labelledby="vendeur-nom">
          <Avatar name={v.nom} src={v.photo_url} size="xl" />
          <div className="vendeur__identite">
            <h1 id="vendeur-nom">{v.nom}</h1>
            <p className="vendeur__meta">
              {v.nb_avis > 0 ? <Rating value={note.toFixed(1)} count={v.nb_avis} /> : <span className="vendeur__nouveau">Nouveau vendeur</span>}
              <span><Icon name="calendar_month" size={18} /> Membre depuis {moisAnnee(v.date_inscription)}</span>
            </p>
          </div>
          <div className="vendeur__actions">
            <SignalerAnnonce type="utilisateur" cibleId={v.id} />
          </div>
        </section>

        <section className="panel vendeur__avis-bloc" aria-labelledby="vendeur-avis">
          <div className="vendeur__avis-entete">
            <h2 className="t-h3" id="vendeur-avis">Avis des acheteurs</h2>
            {v.nb_avis > 0 && (
              <div className="vendeur__note">
                <strong>{note.toFixed(1).replace('.', ',')}</strong>
                <Stars value={note} size={18} />
                <small>{v.nb_avis} avis</small>
              </div>
            )}
          </div>

          {avis.isLoading && <p className="vendeur__info">Chargement des avis…</p>}
          {avis.isError && (
            <p className="vendeur__info" role="alert">
              Avis indisponibles pour le moment. <button type="button" className="ui-link" onClick={() => avis.refetch()}>Réessayer</button>
            </p>
          )}
          {!avis.isLoading && !avis.isError && listeAvis.length === 0 && (
            <p className="vendeur__info">Pas encore d’avis. Seuls les acheteurs d’une commande terminée peuvent noter ce vendeur.</p>
          )}
          {listeAvis.length > 0 && (
            <ul className="vendeur__avis-liste">
              {listeAvis.map((a) => <Avis key={a.id} avis={a} />)}
            </ul>
          )}
          {avis.hasNextPage && (
            <Button variant="secondary" fullWidth onClick={() => avis.fetchNextPage()} loading={avis.isFetchingNextPage}>
              Voir plus d’avis
            </Button>
          )}
        </section>
      </div>
    </div>
  );
}
