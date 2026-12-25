// Étape « Vérifiez votre numéro » (code SMS à 6 chiffres), partagée par
// l'inscription et la connexion d'un compte dont le téléphone n'est pas vérifié.
// API : POST /v1/auth/verify-otp {telephone, code}, POST /v1/auth/renvoyer-otp {telephone}.
//
// Le mot de passe saisi juste avant reste en mémoire dans la page appelante
// (jamais dans l'URL, l'historique ni le stockage) : il sert à connecter
// l'utilisateur automatiquement une fois le numéro vérifié (onVerifie).
import { useState } from "react";
import FlowLayout from "../../layouts/FlowLayout";
import OtpStep from "./OtpStep";
import { Icon } from "../ui";
import { useResendOtp, useVerifyOtp } from "../../hooks/useAuth";
import { maskPhone } from "../../utils/phone";
import { apiMessage } from "../../utils/apiErrors";

export default function VerificationTelephone({ telephone, onVerifie, onRetour, connexionEnCours = false }) {
  const verifier = useVerifyOtp();
  const renvoyer = useResendOtp();
  const [erreur, setErreur] = useState("");
  const masque = maskPhone(telephone);

  const valider = (code) => {
    setErreur("");
    verifier.mutate({ telephone, code }, {
      onSuccess: () => onVerifie(),
      onError: (e) => setErreur(apiMessage(e, "Code incorrect. Vérifiez les 6 chiffres reçus par SMS.")),
    });
  };

  return (
    <FlowLayout
      centered
      icon="sms"
      iconTone={erreur ? "error" : undefined}
      title="Vérifiez votre numéro"
      onBack={onRetour}
      headerRight={<span className="flow__secure"><Icon name="lock" filled /> Connexion sécurisée</span>}
      subtitle={<>Nous avons envoyé un code à 6 chiffres par SMS {masque ? <>au <strong>{masque}</strong></> : "à votre numéro"}. Il protège votre compte et vos paiements.</>}
    >
      <OtpStep
        onVerify={valider}
        onResend={() => renvoyer.mutateAsync(telephone)}
        verifying={verifier.isPending || connexionEnCours}
        verifyingLabel={connexionEnCours ? "Connexion…" : "Vérification en cours…"}
        resending={renvoyer.isPending}
        error={erreur}
        onClearError={() => setErreur("")}
        submitLabel="Vérifier mon numéro"
      />
    </FlowLayout>
  );
}
