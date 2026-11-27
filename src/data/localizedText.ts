import type { ActionMenuEntry, ActorLine, CatalogSkin } from "./types";
import type { LocalizedText, TextLanguage, TextSource } from "@/types/localization";

function pick(chinese: string | null, english: string | null | undefined, source: TextSource | null | undefined, language: TextLanguage): LocalizedText | null {
    if (language === "en" && english)
        return { text: english, ai: source === "ai" };

    return chinese ? { text: chinese, ai: false } : null;
}

export function skinName(skin: CatalogSkin, language: TextLanguage): LocalizedText | null {
    return pick(skin.name, skin.nameEnglish, skin.nameEnglishSource, language);
}

export function roleName(skin: CatalogSkin, language: TextLanguage): LocalizedText | null {
    return pick(skin.roleName, skin.roleNameEnglish, skin.roleNameEnglishSource, language);
}

export function lineText(line: ActorLine | null, language: TextLanguage): LocalizedText | null {
    if (!line)
        return null;

    return pick(line.text, line.textEnglish, line.textEnglishSource, language);
}

export function menuLabel(entry: ActionMenuEntry, language: TextLanguage): string {
    return pick(entry.label, entry.labelEnglish, entry.labelEnglishSource, language)?.text ?? entry.nameID;
}
