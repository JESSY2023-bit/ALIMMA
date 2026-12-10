import { z } from 'zod';

const phoneLocalRegex = /^6[0-9]{8}$/;

export const loginSchema = z.object({
  identifiant: z.string().min(1, "L'email ou le téléphone est requis"),
  password: z.string().min(6, "Le mot de passe doit contenir au moins 6 caractères"),
});

export const registerSchema = z
  .object({
    nom: z.string().min(2, "Le nom complet est requis"),
    telephone: z
      .string()
      .transform((v) => v.replace(/[\s.\-()]/g, ""))
      .refine((v) => phoneLocalRegex.test(v), "Entrez les 9 chiffres de votre numéro (ex. : 6XX XX XX XX)"),
    email: z.string().email("Adresse email invalide").optional().or(z.literal('')),
    password: z.string().min(8, "Le mot de passe doit contenir au moins 8 caractères"),
    codeParrainage: z.string().optional().or(z.literal('')),
    cgu: z.literal(true, { errorMap: () => ({ message: "Vous devez accepter les CGU" }) }),
    // ⚠️ confirmPassword retiré car absent du formulaire Register.jsx
  });

export const otpSchema = z.object({
  code: z.string().length(6, "Le code OTP doit contenir exactement 6 chiffres"),
});

// Mot de passe oublié (D-013). Numéro saisi sans +237, comme à l'inscription.
const telephoneLocal = z
  .string()
  .transform((v) => v.replace(/[\s.\-()]/g, ""))
  .refine((v) => phoneLocalRegex.test(v), "Entrez les 9 chiffres de votre numéro (ex. : 6XX XX XX XX)");

export const forgotPhoneSchema = z.object({ telephone: telephoneLocal });

// Mêmes règles que le backend (validateurs Django) : 8 caractères, pas que des chiffres.
// Un mot de passe trop courant est refusé par le serveur et affiché sous le champ.
export const newPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, "Le mot de passe doit contenir au moins 8 caractères")
      .refine((v) => !/^\d+$/.test(v), "Le mot de passe ne peut pas contenir que des chiffres"),
    confirmPassword: z.string().min(1, "Confirmez le mot de passe"),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "Les deux mots de passe ne correspondent pas",
    path: ["confirmPassword"],
  });
