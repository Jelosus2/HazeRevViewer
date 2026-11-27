import type { Catalog, CatalogSkin } from "./types";
import type { ViewerCatalog, ViewerItem } from "@/types/viewer";

import { DATA_ROOT } from "./fetchData";

function toItem(skin: CatalogSkin): ViewerItem {
    const roleName = skin.roleName ?? `Role ${skin.roleID ?? "?"}`;
    const name = skin.isDefault ? roleName : `${roleName} - ${skin.name}`;

    return {
        id: String(skin.id),
        skinId: skin.id,
        name,
        detail: `${skin.name} - ${skin.id}`,
        searchText: `${name} ${skin.id} ${skin.roleID ?? ""}`.toLocaleLowerCase(),
        thumbnail: skin.thumbnail ? DATA_ROOT + skin.thumbnail : undefined,
        artwork: skin.artwork ? DATA_ROOT + skin.artwork : undefined
    };
}

export function buildViewerCatalog(catalog: Catalog | null): ViewerCatalog {
    const result: ViewerCatalog = { characters: [], scenes: [] };
    if (!catalog)
        return result;

    for (const skin of catalog.skins)
    {
        if (!skin.layers.includes("role"))
            continue;

        result[skin.newSystem ? "scenes" : "characters"].push(toItem(skin));
    }

    return result;
}
