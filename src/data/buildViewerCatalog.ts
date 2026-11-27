import type { Catalog, CatalogSkin } from "./types";
import type { TextLanguage } from "@/types/localization";
import type { ViewerCatalog, ViewerItem } from "@/types/viewer";

import { DATA_ROOT } from "./fetchData";
import { roleName, skinName } from "./localizedText";

function toItem(skin: CatalogSkin, language: TextLanguage): ViewerItem {
    const role = roleName(skin, language);
    const title = skinName(skin, language);
    const roleText = role?.text ?? `Role ${skin.roleID ?? "?"}`;
    const skinText = title?.text ?? String(skin.id);
    const name = skin.isDefault ? roleText : `${roleText} - ${skinText}`;
    const aiNote = role?.ai || title?.ai ? " · AI-translated" : "";
    const searchText = [skin.roleName, skin.roleNameEnglish, skin.name, skin.nameEnglish, skin.id, skin.roleID]
        .filter((value) => value !== null && value !== undefined)
        .join(" ");

    return {
        id: String(skin.id),
        skinId: skin.id,
        name,
        detail: `${skinText} - ${skin.id}${aiNote}`,
        searchText: searchText.toLocaleLowerCase(),
        thumbnail: skin.thumbnail ? DATA_ROOT + skin.thumbnail : undefined,
        artwork: skin.artwork ? DATA_ROOT + skin.artwork : undefined
    };
}

export function buildViewerCatalog(catalog: Catalog | null, language: TextLanguage): ViewerCatalog {
    const result: ViewerCatalog = { characters: [], scenes: [] };
    if (!catalog)
        return result;

    for (const skin of catalog.skins)
    {
        if (!skin.layers.includes("role"))
            continue;

        result[skin.newSystem ? "scenes" : "characters"].push(toItem(skin, language));
    }

    return result;
}
