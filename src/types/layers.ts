export interface SlotLayer {
    id: string;
    name: string;
    hidden: boolean;
}

export interface SlotLayerGroup {
    id: string;
    name: string;
    slots: SlotLayer[];
}

export interface SlotPick {
    id: string;
    name: string;
    group: string;
    hidden: boolean;
}
