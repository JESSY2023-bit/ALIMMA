// src/pages/Login.jsx — Connexion (D-012), avec les cas particuliers :
//  - téléphone pas encore vérifié → étape « Vérifiez votre numéro » puis connexion automatique ;
//  - compte suspendu (403 ACCOUNT_SUSPENDED, D-069) → explication et contact ;
//  - session expirée (D-113) → bandeau d'explication au-dessus du formulaire.
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { loginSchema } from "../schemas/authSchema";
import { useLogin, useVerifyOtp } from "../hooks/useAuth";
import { useAuthContext } from "../hooks/useAuthContext";
import AuthLayout from "../layouts/AuthLayout";
import FlowLayout from "../layouts/FlowLayout";
import OtpStep from "../components/auth/OtpStep";
import VerificationTelephone from "../components/auth/VerificationTelephone";
import { renvoyerOtp } from "../services/auth";
import { Button, Icon, Input, Notice, PasswordInput, useToast } from "../components/ui";
import { maskPhone, normalizeIdentifier } from "../utils/phone";
import { apiCode, apiMessage, isNetworkOrServerError } from "../utils/apiErrors";

// Le backend signale un téléphone non vérifié par un 401 avec ce message (pas de code dédié).
const estTelephoneNonVerifie = (e) => apiCode(e) === "PHONE_NOT_VERIFIED" || /vérifier votre numéro/i.test(apiMessage(e, ""));

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  
  const { login, getDefaultRoute, sessionExpiree, oublierExpiration } = useAuthContext();
  
  const loginMutation = useLogin();
  const verifyOtpMutation = useVerifyOtp();

  const [otp, setOtp] = useState(null);
  const [otpError, setOtpError] = useState("");
  const [badCredentials, setBadCredentials] = useState(false);
  // Identifiants gardés en mémoire le temps de vérifier le téléphone.
  const [aVerifier, setAVerifier] = useState(null);
  const [suspendu, setSuspendu] = useState(false);
  const [emailNonVerifie, setEmailNonVerifie] = useState(false);

  const { register, handleSubmit, watch, formState: { errors } } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { identifiant: "", password: "" },
  });

  const identifiant = watch("identifiant");
  const password = watch("password");
  
  useEffect(() => {
    setBadCredentials(false);
    setSuspendu(false);
    setEmailNonVerifie(false);
  }, [identifiant, password]);

  // Après connexion : retour à la page demandée (PublicOnlyRoute lit le même
  // state.from), sinon page d'accueil du rôle.
  const goNext = () => {
    oublierExpiration();
    const from = location.state?.from?.pathname;
    if (from && from !== "/login" && from !== "/register") navigate(from, { replace: true });
    else setTimeout(() => navigate(getDefaultRoute(), { replace: true }), 0);
  };

  const connecterApresVerification = () => {
    loginMutation.mutate(aVerifier, {
      onSuccess: (response) => { login(response); goNext(); },
      onError: (e) => { setAVerifier(null); toast.error(apiMessage(e, "Connexion impossible, réessayez.")); },
    });
  };

  const onSubmit = (data) => {
    const creds = { identifiant: normalizeIdentifier(data.identifiant), password: data.password };
    setBadCredentials(false);
    loginMutation.mutate(creds, {
      onSuccess: (response) => {
        if (response.otp_requis) {
          setOtp({ sessionToken: response.session_token, creds });
        } else {
          login(response);
          goNext();
        }
      },
      onError: (error) => {
        if (apiCode(error) === "ACCOUNT_SUSPENDED") { setSuspendu(true); return; }
        if (estTelephoneNonVerifie(error)) {
          // Un e-mail ne dit pas quel numéro vérifier : on demande le téléphone.
          if (creds.identifiant.includes("@")) { setEmailNonVerifie(true); return; }
          renvoyerOtp(creds.identifiant).catch(() => {});
          setAVerifier(creds);
          return;
        }
        if (isNetworkOrServerError(error)) {
          toast.show("Réseau trop lent. Votre saisie est conservée.", {
            variant: "error",
            duration: 8000,
            action: { label: "Réessayer", onClick: () => handleSubmit(onSubmit)() },
          });
        } else {
          setBadCredentials(true);
        }
      },
    });
  };

  const verifyOtp = (code) => {
    setOtpError("");
    verifyOtpMutation.mutate(
      { session_token: otp.sessionToken, code },
      {
        onSuccess: (response) => {
          login(response);
          goNext();
        },
        onError: (error) =>
          setOtpError(apiMessage(error, "Code incorrect. Vérifiez les 6 chiffres reçus par SMS.")),
      },
    );
  };

  const resendOtp = () =>
    loginMutation.mutateAsync(otp.creds).then((response) => {
      if (response?.session_token) setOtp((o) => ({ ...o, sessionToken: response.session_token }));
    });

  /* ---------- Téléphone à vérifier avant la première connexion ---------- */
  if (aVerifier) {
    return (
      <VerificationTelephone
        telephone={aVerifier.identifiant}
        onVerifie={connecterApresVerification}
        onRetour={() => setAVerifier(null)}
        connexionEnCours={loginMutation.isPending}
      />
    );
  }

  /* ---------- Étape 2 : code SMS (double authentification, inactive au MVP) ---------- */
  if (otp) {
    const masked = maskPhone(otp.creds.identifiant);
    return (
      <FlowLayout
        centered
        icon="sms"
        iconTone={otpError ? "error" : undefined}
        title="Vérifions que c’est bien vous"
        onBack={() => { setOtp(null); setOtpError(""); }}
        headerRight={<span className="flow__secure"><Icon name="lock" filled /> Connexion sécurisée</span>}
        subtitle={
          <>
            Nous avons envoyé un code à 6 chiffres par SMS {masked ? <>au <strong>{masked}</strong></> : "au numéro de votre compte"}.{" "}
            <button type="button" className="ui-link" onClick={() => setOtp(null)}>Modifier</button>
          </>
        }
      >
        <OtpStep
          onVerify={verifyOtp}
          onResend={resendOtp}
          verifying={verifyOtpMutation.isPending}
          resending={loginMutation.isPending}
          error={otpError}
          onClearError={() => setOtpError("")}
        />
      </FlowLayout>
    );
  }

  /* ---------- Étape 1 : identifiants ---------- */
  return (
    <AuthLayout
      variant="login"
      closeIcon="close"
      onClose={() => navigate("/")}
      heroTitle="Bon retour !"
      heroText="Connectez-vous pour acheter, vendre et discuter."
      title="Se connecter"
      subtitle={<>Nouveau sur ALIMMA ? <Link to="/register" className="ui-link">Créer un compte</Link></>}
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="stack stack--lg">
        {sessionExpiree && (
          <Notice variant="warning" title="Votre session a expiré.">
            Par sécurité, vous avez été déconnecté après une longue inactivité. Reconnectez-vous pour reprendre là où vous en étiez.
          </Notice>
        )}
        {suspendu && (
          <Notice variant="error" title="Compte suspendu">
            Votre compte a été suspendu par l’équipe de modération, par exemple après des signalements. Vos commandes en cours restent protégées.
            Pour en savoir plus ou contester la décision, contactez le support depuis la <Link to="/aide">page d’aide</Link>.
          </Notice>
        )}
        {emailNonVerifie && (
          <Notice variant="warning" title="Numéro de téléphone à vérifier">
            Connectez-vous avec votre numéro de téléphone (et non votre e-mail) : nous vous enverrons un code pour le vérifier.
          </Notice>
        )}
        {badCredentials && (
          <Notice variant="error" title="Identifiant ou mot de passe incorrect.">
            Vérifiez le numéro (sans le +237) ou <Link to="/mot-de-passe-oublie">réinitialisez votre mot de passe</Link>.
          </Notice>
        )}

        <Input
          label="Téléphone ou email" leadingIcon="person" autoComplete="username"
          placeholder="670 12 34 56 ou vous@exemple.cm"
          invalid={badCredentials} error={errors.identifiant?.message}
          {...register("identifiant")}
        />

        <PasswordInput
          leadingIcon="lock" placeholder="Votre mot de passe"
          invalid={badCredentials} error={errors.password?.message}
          labelAction={<Link to="/mot-de-passe-oublie" className="ui-link only-desktop">Mot de passe oublié ?</Link>}
          below={<Link to="/mot-de-passe-oublie" className="ui-link auth__forgot only-mobile">Mot de passe oublié ?</Link>}
          {...register("password")}
        />

        <Button type="submit" size="lg" fullWidth loading={loginMutation.isPending} loadingLabel="Connexion…">
          Se connecter
        </Button>

        <Notice variant="neutral" icon="lock" className="only-mobile">
          Ne communiquez jamais votre mot de passe : ALIMMA ne vous le demandera jamais par téléphone ou WhatsApp.
        </Notice>

        <div className="auth__trust only-desktop">
          <span><Icon name="verified_user" filled /> Paiement protégé</span>
          <span><Icon name="local_shipping" filled /> Livraison suivie</span>
        </div>

        <div className="auth__divider only-mobile">Nouveau sur ALIMMA ?</div>
        <Link to="/register" className="ui-btn ui-btn--secondary ui-btn--lg ui-btn--full only-mobile">
          Créer un compte gratuit
        </Link>
        <p className="auth__center">
          <Link to="/" className="ui-link" style={{ fontWeight: 500, textDecoration: "none", color: "inherit" }}>
            <span className="only-mobile">Continuer sans compte</span>
            <span className="only-desktop">Continuer mes achats sans compte</span>
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}