import type { TextSource } from "@/types/localization";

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
    newSystem: boolean;
    hotspots: Hotspot[];
    states: StateRow[];
    stateMachine: StateMachine | null;
    actionMenu: ActionMenuEntry[];
    actorLines: Record<string, ActorLine>;
    actionMenuGroupStates: Record<string, string>;
    audio: SkinAudio | null;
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
    nameEnglish?: string | null;
    nameEnglishSource?: TextSource | null;
    roleNameEnglish?: string | null;
    roleNameEnglishSource?: TextSource | null;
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

export interface ActionOption {
    touchAnimation: string | null;
    switchAnimation: string | null;
    actorLineID: number | null;
    weight: number | null;
    foregroundAnimation: string | null;
    backgroundAnimation: string | null;
    parseWarning?: string;
}

export interface StateRow {
    rowID: number;
    state: string;
    condition: number;
    options: ActionOption[];
}

export interface StateMachine {
    initialState: string;
    rows: Record<string, Record<string, number>>;
}

export interface ActionMenuEntry {
    id: number;
    stateID: number;
    range: number;
    nameID: string;
    label: string | null;
    touchAnimation: string | null;
    switchAnimation: string | null;
    foregroundAnimation: string | null;
    backgroundAnimation: string | null;
    actorLineID: number | null;
    switchState: number;
    labelEnglish?: string | null;
    labelEnglishSource?: TextSource | null;
}

export interface ActorLine {
    text: string | null;
    audioCue: string | null;
    textEnglish?: string | null;
    textEnglishSource?: TextSource | null;
    readType?: number | null;
    interactionType?: number | null;
    condition?: string | null;
    animation?: string | null;
}

export interface Hotspot {
    region: number;
    x: number;
    y: number;
    width: number;
    height: number;
    parseWarning?: string;
}

export interface VoiceCue {
    part: number;
    start: number;
    duration: number;
}

export interface SkinAudio {
    bankHash: string;
    parts: string[];
    cues: Record<string, VoiceCue>;
}
