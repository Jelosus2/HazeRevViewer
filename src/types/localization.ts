export const textLanguages = [
    { id: "zh-Hant", label: "中文 — Original Chinese" },
    { id: "en", label: "English" }
] as const;

export type TextLanguage = (typeof textLanguages)[number]["id"];
export type TextSource = "official" | "ai";

export interface LocalizedText {
    text: string;
    ai: boolean;
}

export function isTextLanguage(value: unknown): value is TextLanguage {
    return textLanguages.some((language) => language.id === value);
}
