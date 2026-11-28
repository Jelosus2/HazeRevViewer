export const viewerCategories = [
    { id: "characters", label: "Characters" },
    { id: "scenes", label: "Scenes" }
] as const;

export const hotspotModes = [
    { id: "hidden", label: "Hidden" },
    { id: "action", label: "On action" },
    { id: "always", label: "Always" }
] as const;

export type HotspotMode = (typeof hotspotModes)[number]["id"];

export function isHotspotMode(value: unknown): value is HotspotMode {
    return hotspotModes.some((mode) => mode.id === value);
}

export type ViewerCategory = (typeof viewerCategories)[number]["id"];

export interface ViewerItem {
    id: string;
    skinId: number;
    name: string;
    detail: string;
    searchText: string;
    thumbnail?: string;
    artwork?: string;
}

export type ViewerCatalog = Record<ViewerCategory, ViewerItem[]>;

export interface ViewerArtwork {
    src: string;
    title: string;
}
