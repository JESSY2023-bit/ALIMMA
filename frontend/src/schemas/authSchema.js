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