export const viewerCategories = [
    { id: "characters", label: "Characters" },
    { id: "scenes", label: "Scenes" }
] as const;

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
