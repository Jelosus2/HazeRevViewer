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

export interface Catalog {
    packageVersion: string;
    stages: Record<StageName, Stage>;
    skins: Array<{
        id: number;
        roleID: number | null;
        name: string;
        newSystem: boolean;
        file: string
    }>;
}
