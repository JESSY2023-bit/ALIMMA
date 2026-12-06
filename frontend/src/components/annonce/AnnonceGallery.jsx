


// import { useState, useEffect } from 'react';
// import { Icon } from '../ui/Icon';
// import { fixImageUrl } from '../../utils/image';

// export default function AnnonceGallery({ images = [] }) {
//   const [activeImage, setActiveImage] = useState(0);
//   const [brokenImages, setBrokenImages] = useState({});

//   // Reset quand la liste change (navigation vers une autre annonce)
//   useEffect(() => {
//     setActiveImage(0);
//     setBrokenImages({});
//   }, [images]);

//   const displayImages =
//     images.length > 0
//       ? images.map(fixImageUrl)
//       : ['https://placehold.co/600x600?text=ALIMMA'];

//   const handleError = (idx) => {
//     setBrokenImages((prev) => ({ ...prev, [idx]: true }));
//   };

//   const getSrc = (idx) =>
//     brokenImages[idx]
//       ? 'https://placehold.co/600x600?text=Image+Indisponible'
//       : displayImages[idx];

//   const mainImage = getSrc(activeImage);

//   return (
//     <div style={{ display: 'flex', gap: '16px', flexDirection: 'column' }}>
//       <div
//         className="panel"
//         style={{
//           position: 'relative',
//           aspectRatio: '1/1',
//           overflow: 'hidden',
//           display: 'flex',
//           alignItems: 'center',
//           justifyContent: 'center',
//         }}
//       >
//         <img
//           src={mainImage}
//           alt="Annonce"
//           onError={() => handleError(activeImage)}
//           style={{
//             width: '100%',
//             height: '100%',
//             objectFit: 'contain',
//             mixBlendMode: 'multiply',
//           }}
//         />
//         {displayImages.length > 1 && (
//           <>
//             <button
//               onClick={() =>
//                 setActiveImage((prev) =>
//                   prev === 0 ? displayImages.length - 1 : prev - 1,
//                 )
//               }
//               style={{
//                 position: 'absolute',
//                 left: 16,
//                 top: '50%',
//                 transform: 'translateY(-50%)',
//                 width: 40,
//                 height: 40,
//                 borderRadius: '50%',
//                 background: 'white',
//                 border: 'none',
//                 boxShadow: 'var(--ombre-1)',
//                 display: 'grid',
//                 placeItems: 'center',
//                 cursor: 'pointer',
//               }}
//             >
//               <Icon name="chevron_left" />
//             </button>
//             <button
//               onClick={() =>
//                 setActiveImage((prev) =>
//                   prev === displayImages.length - 1 ? 0 : prev + 1,
//                 )
//               }
//               style={{
//                 position: 'absolute',
//                 right: 16,
//                 top: '50%',
//                 transform: 'translateY(-50%)',
//                 width: 40,
//                 height: 40,
//                 borderRadius: '50%',
//                 background: 'white',
//                 border: 'none',
//                 boxShadow: 'var(--ombre-1)',
//                 display: 'grid',
//                 placeItems: 'center',
//                 cursor: 'pointer',
//               }}
//             >
//               <Icon name="chevron_right" />
//             </button>
//           </>
//         )}
//         <span
//           style={{
//             position: 'absolute',
//             bottom: 16,
//             left: 16,
//             background: 'rgba(0,0,0,0.6)',
//             color: 'white',
//             padding: '4px 12px',
//             borderRadius: '20px',
//             fontSize: '13px',
//           }}
//         >
//           {activeImage + 1} / {displayImages.length}
//         </span>
//       </div>

//       {displayImages.length > 1 && (
//         <div
//           style={{
//             display: 'flex',
//             gap: '12px',
//             overflowX: 'auto',
//             paddingBottom: '8px',
//           }}
//         >
//           {displayImages.map((_, idx) => (
//             <button
//               key={idx}
//               onClick={() => setActiveImage(idx)}
//               style={{
//                 width: '80px',
//                 height: '80px',
//                 flexShrink: 0,
//                 borderRadius: 'var(--rayon-md)',
//                 overflow: 'hidden',
//                 border:
//                   activeImage === idx
//                     ? '2px solid var(--marque-primaire)'
//                     : '2px solid transparent',
//                 cursor: 'pointer',
//                 padding: 0,
//               }}
//             >
//               <img
//                 src={getSrc(idx)}
//                 alt={`Vignette ${idx}`}
//                 onError={() => handleError(idx)}
//                 style={{ width: '100%', height: '100%', objectFit: 'cover' }}
//               />
//             </button>
//           ))}
//         </div>
//       )}
//     </div>
//   );
// }



import { useState } from 'react';
import { Icon } from '../ui/Icon';
import { fixImageUrl } from '../../utils/image';

export default function AnnonceGallery({ images = [] }) {
  const [activeImage, setActiveImage] = useState(0);
  const [brokenImages, setBrokenImages] = useState({});
  const [prevImages, setPrevImages] = useState(images);

<<<<<<< HEAD
=======
  // ✅ Reset pendant le render (React re-render immédiatement, sans cascading effect)
  if (images !== prevImages) {
    setPrevImages(images);
    setActiveImage(0);
    setBrokenImages({});
  }

>>>>>>> abb3cf21dee36d0a115c0aef4b621cf83031e4c6
  const displayImages =
    images.length > 0
      ? images.map(fixImageUrl)
      : ['https://placehold.co/600x600?text=ALIMMA'];

  const handleError = (idx) => {
    setBrokenImages((prev) => ({ ...prev, [idx]: true }));
  };

  const getSrc = (idx) =>
    brokenImages[idx]
      ? 'https://placehold.co/600x600?text=Image+Indisponible'
      : displayImages[idx];

  const mainImage = getSrc(activeImage);

  return (
    <div style={{ display: 'flex', gap: '16px', flexDirection: 'column' }}>
      <div
        className="panel"
        style={{
          position: 'relative',
          aspectRatio: '1/1',
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <img
          src={mainImage}
          alt="Annonce"
          onError={() => handleError(activeImage)}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'contain',
            mixBlendMode: 'multiply',
          }}
        />
        {displayImages.length > 1 && (
          <>
            <button
              onClick={() =>
                setActiveImage((prev) =>
                  prev === 0 ? displayImages.length - 1 : prev - 1,
                )
              }
              style={{
                position: 'absolute',
                left: 16,
                top: '50%',
                transform: 'translateY(-50%)',
                width: 40,
                height: 40,
                borderRadius: '50%',
                background: 'white',
                border: 'none',
                boxShadow: 'var(--ombre-1)',
                display: 'grid',
                placeItems: 'center',
                cursor: 'pointer',
              }}
            >
              <Icon name="chevron_left" />
            </button>
            <button
              onClick={() =>
                setActiveImage((prev) =>
                  prev === displayImages.length - 1 ? 0 : prev + 1,
                )
              }
              style={{
                position: 'absolute',
                right: 16,
                top: '50%',
                transform: 'translateY(-50%)',
                width: 40,
                height: 40,
                borderRadius: '50%',
                background: 'white',
                border: 'none',
                boxShadow: 'var(--ombre-1)',
                display: 'grid',
                placeItems: 'center',
                cursor: 'pointer',
              }}
            >
              <Icon name="chevron_right" />
            </button>
          </>
        )}
        <span
          style={{
            position: 'absolute',
            bottom: 16,
            left: 16,
            background: 'rgba(0,0,0,0.6)',
            color: 'white',
            padding: '4px 12px',
            borderRadius: '20px',
            fontSize: '13px',
          }}
        >
          {activeImage + 1} / {displayImages.length}
        </span>
      </div>

      {displayImages.length > 1 && (
        <div
          style={{
            display: 'flex',
            gap: '12px',
            overflowX: 'auto',
            paddingBottom: '8px',
          }}
        >
          {displayImages.map((_, idx) => (
            <button
              key={idx}
              onClick={() => setActiveImage(idx)}
              style={{
                width: '80px',
                height: '80px',
                flexShrink: 0,
                borderRadius: 'var(--rayon-md)',
                overflow: 'hidden',
                border:
                  activeImage === idx
                    ? '2px solid var(--marque-primaire)'
                    : '2px solid transparent',
                cursor: 'pointer',
                padding: 0,
              }}
            >
              <img
                src={getSrc(idx)}
                alt={`Vignette ${idx}`}
                onError={() => handleError(idx)}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
