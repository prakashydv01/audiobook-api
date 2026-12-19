// Languages a book can be in. To add one, add a line here (and in the app's src/lib/languages.ts).
export const LANGUAGES = [
  { code: "ne", label: "Nepali" },
  { code: "en", label: "English" },
  { code: "hi", label: "Hindi" },
  { code: "mai", label: "Maithili" },
  { code: "bho", label: "Bhojpuri" },
  { code: "other", label: "Other" },
] as const;

export const LANGUAGE_CODES = LANGUAGES.map((l) => l.code) as [string, ...string[]];
export const languageLabel = (code?: string) => LANGUAGES.find((l) => l.code === code)?.label ?? "";