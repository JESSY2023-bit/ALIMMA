// import { useState } from 'react';
// import { useNavigate } from 'react-router-dom';
// import { useForm } from 'react-hook-form';
// import { zodResolver } from '@hookform/resolvers/zod';
// import { createAnnonceSchema } from '../schemas/annonceSchema';
// import { useCreateAnnonce } from '../hooks/useAnnonceMutations';
// import { useCategories } from '../hooks/useCategories'; // ⬅️ Import du hook
// import { Input } from '../components/ui/Input';
// import { Button } from '../components/ui/button';
// import { Icon } from '../components/ui/Icon';

// export default function PublierAnnonce() {
//   const navigate = useNavigate();
//   const createMutation = useCreateAnnonce();
//   const [images, setImages] = useState([]);

//   // ⬇️ Récupération des catégories
//   const { data: categories, isLoading: catsLoading } = useCategories();

//   const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm({
//     resolver: zodResolver(createAnnonceSchema),
//     defaultValues: { etat: 'occasion', type_vente: 'fixe' }
//   });

//   const typeVente = watch('type_vente');
//   const etat = watch('etat');

//   // ⬇️ Aplatissement de l'arbre des catégories pour le menu déroulant
//   const flatCategories = [];
//   if (categories) {
//     categories.forEach(parent => {
//       flatCategories.push({ id: parent.id, nom: parent.nom });
//       if (parent.enfants && parent.enfants.length > 0) {
//         parent.enfants.forEach(child => {
//           flatCategories.push({ id: child.id, nom: child.nom, isChild: true });
//         });
//       }
//     });
//   }

//   const handleImageUpload = (e) => {
//     const files = Array.from(e.target.files);
//     if (images.length + files.length > 8) return alert('Maximum 8 photos.');
//     setImages([...images, ...files]);
//   };

//   const removeImage = (index) => setImages(images.filter((_, i) => i !== index));

//   const onSubmit = (data) => {
//     const formData = new FormData();
//     Object.keys(data).forEach(key => {
//       if (data[key] !== undefined && data[key] !== null) {
//         formData.append(key, data[key]);
//       }
//     });
//     images.forEach(img => formData.append('images[]', img));

//     createMutation.mutate(formData, {
//       onSuccess: () => navigate('/mes-annonces')
//     });
//   };

//   return (
//     <div className="site-wrap page" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 1fr)', gap: '32px' }}>
      
//       {/* Formulaire (Gauche) */}
//       <form onSubmit={handleSubmit(onSubmit)} style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
//         <h1 className="t-h1">Publier une annonce</h1>

//         {/* Section 1 : Photos */}
//         <section className="panel" style={{ padding: '24px' }}>
//           <h2 className="t-h3" style={{ marginBottom: '16px' }}>1. Photos</h2>
//           <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
//             {images.map((img, i) => (
//               <div key={i} style={{ position: 'relative', width: '100px', height: '100px', borderRadius: '8px', overflow: 'hidden', border: '1px solid var(--bordure-forte)' }}>
//                 <img src={URL.createObjectURL(img)} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
//                 <button type="button" onClick={() => removeImage(i)} style={{ position: 'absolute', top: 4, right: 4, background: 'white', border: 'none', borderRadius: '50%', cursor: 'pointer' }}><Icon name="close" size={16} /></button>
//               </div>
//             ))}
//             {images.length < 8 && (
//               <label style={{ width: '100px', height: '100px', border: '2px dashed var(--bordure-forte)', borderRadius: '8px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'var(--texte-tertiaire)' }}>
//                 <Icon name="add_a_photo" />
//                 <span className="t-legende">Ajouter</span>
//                 <input type="file" multiple accept="image/*" onChange={handleImageUpload} style={{ display: 'none' }} />
//               </label>
//             )}
//           </div>
//         </section>

//         {/* Section 2 : Informations */}
//         <section className="panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
//           <h2 className="t-h3">2. Informations</h2>
          
//           <Input label="Titre" placeholder="Ex: MacBook Air M1..." error={errors.titre?.message} {...register('titre')} />
          
//           <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            
//             {/* ⬇️ LE SELECT DE CATÉGORIE ICI */}
//             <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
//               <label className="ui-label">Catégorie <span style={{ color: 'var(--etat-erreur)' }}>*</span></label>
//               <div className="ui-control ui-select" style={{ position: 'relative' }}>
//                 <select
//                   {...register('categorie_id', { valueAsNumber: true })}
//                   className="ui-control__input"
//                   disabled={catsLoading}
//                   defaultValue=""
//                 >
//                   <option value="" disabled>Sélectionnez une catégorie</option>
//                   {flatCategories.map(cat => (
//                     <option key={cat.id} value={cat.id}>
//                       {cat.isChild ? `↳ ${cat.nom}` : cat.nom}
//                     </option>
//                   ))}
//                 </select>
//                 <Icon name="expand_more" className="ui-select__chevron" />
//               </div>
//               {errors.categorie_id && <span className="ui-msg ui-msg--error">{errors.categorie_id.message}</span>}
//             </div>

//             <Input label="Ville" placeholder="Ex: Douala" error={errors.ville?.message} {...register('ville')} />
//           </div>

//           <Input label="Description" multiline rows={4} placeholder="Décrivez votre article..." error={errors.description?.message} {...register('description')} />
          
//           {/* Toggle État */}
//           <div>
//             <span className="ui-label">État</span>
//             <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
//               <Button type="button" variant={etat === 'neuf' ? 'primary' : 'secondary'} onClick={() => setValue('etat', 'neuf')}>Neuf</Button>
//               <Button type="button" variant={etat === 'occasion' ? 'primary' : 'secondary'} onClick={() => setValue('etat', 'occasion')}>Occasion</Button>
//             </div>
//           </div>
//         </section>

//         {/* Section 3 : Type de vente */}
//         <section className="panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
//           <h2 className="t-h3">3. Type de vente et prix</h2>
          
//           <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
//             <button type="button" onClick={() => setValue('type_vente', 'fixe')} style={{ padding: '16px', borderRadius: '8px', border: typeVente === 'fixe' ? '2px solid var(--marque-primaire)' : '1px solid var(--bordure-forte)', background: typeVente === 'fixe' ? 'var(--violet-50)' : 'white', textAlign: 'left', cursor: 'pointer' }}>
//               <Icon name="sell" style={{ color: 'var(--marque-primaire)' }} />
//               <div style={{ fontWeight: 700, marginTop: '8px' }}>Prix fixe</div>
//               <div className="t-petit" style={{ color: 'var(--texte-secondaire)' }}>L'acheteur paie le prix affiché.</div>
//             </button>
//             <button type="button" onClick={() => setValue('type_vente', 'enchere')} style={{ padding: '16px', borderRadius: '8px', border: typeVente === 'enchere' ? '2px solid var(--marque-primaire)' : '1px solid var(--bordure-forte)', background: typeVente === 'enchere' ? 'var(--violet-50)' : 'white', textAlign: 'left', cursor: 'pointer' }}>
//               <Icon name="gavel" style={{ color: 'var(--marque-primaire)' }} />
//               <div style={{ fontWeight: 700, marginTop: '8px' }}>Enchère</div>
//               <div className="t-petit" style={{ color: 'var(--texte-secondaire)' }}>Le meilleur offrant remporte l'article.</div>
//             </button>
//           </div>

//           <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
//             <Input label="Prix (FCFA)" type="number" error={errors.prix?.message} {...register('prix', { valueAsNumber: true })} />
//             {typeVente === 'enchere' && (
//               <Input label="Pas d'enchère (FCFA)" type="number" />
//             )}
//           </div>
//         </section>

//         <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
//           <Button type="button" variant="ghost">Enregistrer le brouillon</Button>
//           <Button type="submit" variant="primary" size="lg" loading={createMutation.isPending}>
//             <Icon name="send" /> Envoyer en modération
//           </Button>
//         </div>
//       </form>

//       {/* Aperçu (Droite) */}
//       <aside style={{ position: 'sticky', top: '100px', height: 'fit-content' }}>
//         <h3 className="t-h4" style={{ marginBottom: '16px' }}>Aperçu de votre annonce</h3>
//         <div className="panel" style={{ padding: '16px' }}>
//           <div style={{ aspectRatio: '1/1', background: 'var(--neutre-100)', borderRadius: '8px', display: 'grid', placeItems: 'center', marginBottom: '16px', overflow: 'hidden' }}>
//             {images[0] ? (
//               <img src={URL.createObjectURL(images[0])} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
//             ) : (
//               <Icon name="image" size={48} style={{ color: 'var(--neutre-400)' }} />
//             )}
//           </div>
//           <h4 className="t-h4">{watch('titre') || 'Titre de votre annonce'}</h4>
//           <p className="t-prix-m" style={{ color: 'var(--marque-primaire)', marginTop: '8px' }}>
//             {watch('prix') ? new Intl.NumberFormat('fr-CM').format(watch('prix')) : '0'} FCFA
//           </p>
//         </div>
//       </aside>
//     </div>
//   );
// }


// import { useState, useEffect } from 'react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { createAnnonceSchema } from '../schemas/annonceSchema';
import { useCreateAnnonce } from '../hooks/useAnnonceMutations';
import { useCategories } from '../hooks/useCategories';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/button';
import { Icon } from '../components/ui/Icon';

export default function PublierAnnonce() {
  const navigate = useNavigate();
  const createMutation = useCreateAnnonce();
  const [images, setImages] = useState([]);
  const [globalError, setGlobalError] = useState('');

  const { data: categories, isLoading: catsLoading } = useCategories();

  const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm({
    resolver: zodResolver(createAnnonceSchema),
    defaultValues: { 
      etat: 'occasion', 
      type_vente: 'fixe',
      titre: '',
      description: '',
      ville: '',
      prix: undefined,
      categorie_id: undefined
    }
  });

  // Aplatissement des catégories
  const flatCategories = [];
  if (categories) {
    const cats = Array.isArray(categories) ? categories : (categories.data || []);
    cats.forEach(parent => {
      flatCategories.push({ id: parent.id, nom: parent.nom, isChild: false });
      if (parent.enfants && parent.enfants.length > 0) {
        parent.enfants.forEach(child => {
          flatCategories.push({ id: child.id, nom: child.nom, isChild: true });
        });
      }
    });
  }

  const handleImageUpload = (e) => {
    const files = Array.from(e.target.files);
    if (images.length + files.length > 8) return alert('Maximum 8 photos.');
    setImages([...images, ...files]);
    e.target.value = null;
  };

  const removeImage = (index) => setImages(images.filter((_, i) => i !== index));

  const onSubmit = (data) => {
    setGlobalError('');

    if (images.length === 0) {
      setGlobalError("Veuillez ajouter au moins une photo.");
      return;
    }

    const formData = new FormData();
    
    // Ajout des champs textes
    Object.keys(data).forEach(key => {
      if (data[key] !== undefined && data[key] !== null && data[key] !== '') {
        formData.append(key, String(data[key]));
      }
    });
    
    // 🔥 LA CORRECTION EST ICI : On retire les crochets
    images.forEach((img) => {
      formData.append('images', img); 
    });

    // Debug pour vérifier
    console.log("Contenu du FormData envoyé :");
    for (let pair of formData.entries()) {
      console.log(pair[0], pair[1]);
    }

    createMutation.mutate(formData, {
      onSuccess: () => {
        alert('Annonce créée avec succès !');
        navigate('/mes-annonces');
      },
      onError: (error) => {
        console.error("Erreur API :", error.response?.data || error.message);
        const details = error.response?.data?.details;
        if (details) {
          const firstKey = Object.keys(details)[0];
          setGlobalError(`Erreur sur "${firstKey}" : ${details[firstKey][0]}`);
        } else {
          setGlobalError(error.response?.data?.message || "Erreur inconnue.");
        }
      }
    });
  };

  return (
    <div className="site-wrap page" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 1fr)', gap: '32px' }}>
      <form onSubmit={handleSubmit(onSubmit)} style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
        <h1 className="t-h1">Publier une annonce</h1>

        {globalError && (
          <div className="ui-alert" role="alert">
            <Icon name="error" />
            <div className="ui-alert__text">{globalError}</div>
          </div>
        )}

        {/* Photos */}
        <section className="panel" style={{ padding: '24px' }}>
          <h2 className="t-h3" style={{ marginBottom: '16px' }}>1. Photos</h2>
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
            {images.map((img, i) => (
              <div key={i} style={{ position: 'relative', width: '100px', height: '100px', borderRadius: '8px', overflow: 'hidden', border: '1px solid var(--bordure-forte)' }}>
                <img src={URL.createObjectURL(img)} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                <button type="button" onClick={() => removeImage(i)} style={{ position: 'absolute', top: 4, right: 4, background: 'white', border: 'none', borderRadius: '50%', cursor: 'pointer', padding: '2px', display: 'grid', placeItems: 'center' }}><Icon name="close" size={16} /></button>
              </div>
            ))}
            {images.length < 8 && (
              <label style={{ width: '100px', height: '100px', border: '2px dashed var(--bordure-forte)', borderRadius: '8px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'var(--texte-tertiaire)' }}>
                <Icon name="add_a_photo" />
                <span className="t-legende">Ajouter</span>
                <input type="file" multiple accept="image/*" onChange={handleImageUpload} style={{ display: 'none' }} />
              </label>
            )}
          </div>
        </section>

        {/* Infos */}
        <section className="panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <h2 className="t-h3">2. Informations</h2>
          
          <Input label="Titre" placeholder="Ex: MacBook Air M1..." error={errors.titre?.message} {...register('titre')} />
          
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label className="ui-label">Catégorie *</label>
              <div className="ui-control ui-select" style={{ position: 'relative' }}>
                <select {...register('categorie_id', { valueAsNumber: true })} className="ui-control__input" disabled={catsLoading} defaultValue="" style={{ background: 'transparent', appearance: 'none', cursor: 'pointer' }}>
                  <option value="" disabled>Sélectionnez une catégorie</option>
                  {flatCategories.map(cat => (
                    <option key={cat.id} value={cat.id}>{cat.isChild ? `↳ ${cat.nom}` : cat.nom}</option>
                  ))}
                </select>
                <Icon name="expand_more" className="ui-select__chevron" />
              </div>
              {errors.categorie_id && <span className="ui-msg ui-msg--error">{errors.categorie_id.message}</span>}
            </div>
            <Input label="Ville" placeholder="Ex: Douala" error={errors.ville?.message} {...register('ville')} />
          </div>

          <Input label="Description" multiline rows={4} placeholder="Décrivez..." error={errors.description?.message} {...register('description')} />
          
          <div>
            <span className="ui-label">État</span>
            <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
              <Button type="button" variant={watch('etat') === 'neuf' ? 'primary' : 'secondary'} onClick={() => setValue('etat', 'neuf', { shouldValidate: true })}>Neuf</Button>
              <Button type="button" variant={watch('etat') === 'occasion' ? 'primary' : 'secondary'} onClick={() => setValue('etat', 'occasion', { shouldValidate: true })}>Occasion</Button>
            </div>
          </div>
        </section>

        {/* Prix */}
        <section className="panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <h2 className="t-h3">3. Type de vente et prix</h2>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <Input label="Prix (FCFA)" type="number" error={errors.prix?.message} {...register('prix', { valueAsNumber: true })} />
          </div>
        </section>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
          <Button type="submit" variant="primary" size="lg" loading={createMutation.isPending}>
            <Icon name="send" /> Envoyer en modération
          </Button>
        </div>
      </form>

      {/* Aperçu */}
      <aside style={{ position: 'sticky', top: '100px', height: 'fit-content' }}>
        <h3 className="t-h4" style={{ marginBottom: '16px' }}>Aperçu</h3>
        <div className="panel" style={{ padding: '16px' }}>
          <div style={{ aspectRatio: '1/1', background: 'var(--neutre-100)', borderRadius: '8px', display: 'grid', placeItems: 'center', overflow: 'hidden' }}>
            {images[0] ? <img src={URL.createObjectURL(images[0])} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain' }} /> : <Icon name="image" size={48} style={{ color: 'var(--neutre-400)' }} />}
          </div>
          <h4 className="t-h4" style={{ marginTop: '16px' }}>{watch('titre') || 'Titre'}</h4>
          <p className="t-prix-m" style={{ color: 'var(--marque-primaire)', marginTop: '8px', fontWeight: 800 }}>{watch('prix') ? new Intl.NumberFormat('fr-CM').format(watch('prix')) : '0'} FCFA</p>
        </div>
      </aside>
    </div>
  );
}