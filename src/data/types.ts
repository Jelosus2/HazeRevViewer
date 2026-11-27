export type LayerName = "background" | "role" | "foreground";
export type StageName = "home" | "skin";

export interface Vector3 {
    x: number;
    y: number;
    z: number;
}

export interface Placement {
    x: number;
    y: number;
    scale: number;
    flag: string | null;
    raw: string;
}

export interface PrefabNode {
    name: string;
    active: boolean;
    transform?: { position: Vector3; scale: Vector3 };
    spine?: { skeleton: string | null };
    children?: PrefabNode[];
}

export interface SkinLayer {
    source: string;
    prefab?: PrefabNode;
    error?: string;
    sprite?: boolean;
    empty?: boolean;
    image?: string;
}

export interface SkinRecord {
    id: number;
    roleID: number | null;
    name: string;
    defaultState: string | null;
    placement: {
        home: Placement | null;
        archive: Placement | null;
        background: Placement | null;
        foreground: Placement | null;
    };
    layers: Partial<Record<LayerName, SkinLayer>>;
    fallback: { home: number | null; background: boolean; foreground: boolean };
    initialAnimations: Record<LayerName, string>;
}

export interface StageRoot {
    x: number;
    y: number;
    scale: number;
    size: [number, number];
}

export interface Stage {
    form: string;
    roots: Record<LayerName, StageRoot>;
    frame: [number, number];
}

export interface CatalogSkin {
    id: number;
    roleID: number | null;
    roleName: string | null;
    name: string;
    isDefault: boolean;
    newSystem: boolean;
    file: string;
    thumbnail: string | null;
    artwork: string | null;
    layers: LayerName[];
}

export interface Catalog {
    packageVersion: string;
    stages: Record<StageName, Stage>;
    skins: CatalogSkin[];
}

export interface HomeRecord {
    id: number;
    placement: {
        background: Placement | null;
        foreground: Placement | null;
    };
    layers: Partial<Record<LayerName, SkinLayer>>;
}
