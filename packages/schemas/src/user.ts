import { z } from "zod";
import { isValidCountryCode } from "./countries";
import { MasterOnboardingStep } from "./onboarding";

export const lichessPerfSchema = z.object({
  rating: z.number().int(),
  games: z.number().int().optional(),
  rd: z.number().int().optional(),
  prog: z.number().int().optional(),
  prov: z.boolean().optional(),
  rank: z.number().int().optional(),
});

export const lichessRatingsSchema = z.record(z.string(), lichessPerfSchema);

export const profileSectionsSchema = z.array(
  z.object({
    title: z.string(),
    content: z.string(),
  })
);

export const userSchemaBase = z.object({
  id: z.number().int().positive(),

  email: z.string(),

  username: z.string(),

  name: z.string().nullish(),

  lastname: z.string().nullish(),

  isMaster: z.boolean().default(false),

  isPrivate: z.boolean().default(false),

  status: z.enum(["active", "disabled"]).default("active"),

  title: z.string().nullish(),

  rating: z.number().int().nullish(),

  bio: z.string().nullish(),

  profileSections: profileSectionsSchema.nullish(),

  profilePictureThumbnailUrl: z.string().nullish(),

  profilePictureUrl: z.string().nullish(),

  chesscomUrl: z.string().nullish(),

  lichessUrl: z.string().nullish(),

  lichessRatings: lichessRatingsSchema.nullish(),

  schedule: z.array(z.any()).nullish(),

  hourlyRate: z.number().nullish(),

  languages: z.array(z.string()).nullish(),

  teachingFocuses: z.array(z.string()).nullish(),

  youtubeVideos: z.array(z.string()).nullish(),

  phoneNumber: z.string().nullish(),

  location: z.string().nullish(),

  country: z
    .string()
    .nullish()
    .transform((value) =>
      !value || value.trim() === "" ? null : value.trim().toUpperCase()
    )
    .refine((value) => isValidCountryCode(value), {
      message: "Invalid or restricted country",
    }),

  twitchUrl: z.string().nullable().optional(),

  youtubeUrl: z.string().nullable().optional(),

  instagramUrl: z.string().nullable().optional(),

  xUrl: z.string().nullable().optional(),

  facebookUrl: z.string().nullable().optional(),

  tiktokUrl: z.string().nullable().optional(),

  avgReviewRating: z.number().nullable().optional(),

  studentsCount: z.number().nullable().optional(),
});

export type BaseUser = z.infer<typeof userSchemaBase>;

export const getMeUserSchema = userSchemaBase.extend({
  onboardingStatus: z
    .nativeEnum(MasterOnboardingStep)
    .default(MasterOnboardingStep.BasicInfo),
});

export type GetMeUser = z.infer<typeof getMeUserSchema>;

export const userListSchema = z.array(userSchemaBase);

const optionalQueryValue = (value: unknown) =>
  value === "" || value === undefined || value === null ? undefined : value;

export const masterStudentQuerySchema = z.object({
  q: z.preprocess(optionalQueryValue, z.string().trim().min(1).max(80).optional()),
});

export const masterStudentSchema = z.object({
  id: z.number().int().positive(),
  username: z.string(),
  name: z.string().nullish(),
  lastname: z.string().nullish(),
});

export const masterStudentListSchema = z.object({
  items: z.array(masterStudentSchema),
});

export type MasterStudentQuery = z.infer<typeof masterStudentQuerySchema>;
export type MasterStudent = z.infer<typeof masterStudentSchema>;
export type MasterStudentList = z.infer<typeof masterStudentListSchema>;

export const userQuerySchema = z.object({
  username: z.string().min(1).optional(),
  email: z.string().optional(),
  title: z.string().min(1).optional(),
  limit: z
    .string()
    .regex(/^\d+$/)
    .transform((val) => parseInt(val, 10))
    .optional(),

  isMaster: z
    .string()
    .transform((val) => val === "true")
    .optional(),

  minRating: z
    .string()
    .regex(/^\d+$/)
    .transform((val) => parseInt(val, 10))
    .optional(),

  maxRating: z
    .string()
    .regex(/^\d+$/)
    .transform((val) => parseInt(val, 10))
    .optional(),
});
