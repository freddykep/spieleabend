import { z } from "zod";

export const username = z
  .string({ error: "Bitte gib einen Benutzernamen ein." })
  .trim()
  .min(3, "Der Benutzername muss mindestens 3 Zeichen lang sein.")
  .max(24, "Der Benutzername darf höchstens 24 Zeichen lang sein.")
  .regex(/^[\p{L}\p{N}][\p{L}\p{N} ._-]*$/u, "Erlaubt sind Buchstaben, Zahlen, Leerzeichen sowie . _ -");

export const password = z
  .string({ error: "Bitte gib ein Passwort ein." })
  .min(6, "Das Passwort muss mindestens 6 Zeichen lang sein.")
  .max(72, "Das Passwort darf höchstens 72 Zeichen lang sein.");

export const registerSchema = z
  .object({ username, password, passwordConfirm: z.string() })
  .refine((v) => v.password === v.passwordConfirm, {
    message: "Die Passwörter stimmen nicht überein.",
    path: ["passwordConfirm"],
  });

export const loginSchema = z.object({
  username: z.string().trim().min(1, "Bitte gib deinen Benutzernamen ein."),
  password: z.string().min(1, "Bitte gib dein Passwort ein."),
});

export const resetSchema = z
  .object({
    username: z.string().trim().min(1, "Bitte gib deinen Benutzernamen ein."),
    code: z.string().regex(/^\d{6}$/, "Der Code besteht aus 6 Ziffern."),
    password,
    passwordConfirm: z.string(),
  })
  .refine((v) => v.password === v.passwordConfirm, {
    message: "Die Passwörter stimmen nicht überein.",
    path: ["passwordConfirm"],
  });

export const placementSchema = z.enum(["first", "second", "third", "other", "loss"]);

const pts = z.number().int().min(0).max(1000).nullable();

export const gameSchema = z.object({
  name: z.string().trim().min(1, "Bitte gib einen Namen ein.").max(60),
  description: z.string().trim().max(300).default(""),
  icon: z.string().trim().max(8).nullable().optional(),
  active: z.boolean().default(true),
  pointsFirst: pts,
  pointsSecond: pts,
  pointsThird: pts,
  pointsOther: pts,
  pointsLoss: pts,
});

export const submissionCreateSchema = z.object({
  gameId: z.string().uuid(),
  placement: placementSchema,
});

export const submissionPatchSchema = z.object({
  status: z.enum(["pending", "confirmed", "rejected"]).optional(),
  placement: placementSchema.optional(),
  participantId: z.string().uuid().optional(),
  gameId: z.string().uuid().optional(),
});
