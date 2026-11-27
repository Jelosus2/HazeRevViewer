import type { ActionMenuEntry, ActionOption, ActorLine, LayerName, SkinRecord } from "@/data/types";
import type { Spine } from "@pixi-spine/runtime-3.8";

export type SceneLayers = Partial<Record<LayerName, Spine>>;

export interface LayerAnimations {
    touchAnimation: string | null;
    switchAnimation: string | null;
    foregroundAnimation: string | null;
    backgroundAnimation: string | null;
}

export interface Reaction {
    line: ActorLine | null;
    state: string;
}

export interface SceneInteractions {
    currentState: () => string;
    tap: (region: number) => Reaction | null;
    playMenuEntry: (entry: ActionMenuEntry) => { line: ActorLine | null; state: string; done: Promise<void> };
}

function hasAnimation(spine: Spine, name: string): boolean {
    return spine.spineData.findAnimation(name) !== null;
}

function playOnLayer(spine: Spine, name: string, returnAnimation: string | null): Promise<void> | null {
    if (!hasAnimation(spine, name))
        return null;

    if (!returnAnimation)
    {
        spine.state.setAnimation(0, name, true);
        return null;
    }

    const entry = spine.state.setAnimation(0, name, false);

    if (hasAnimation(spine, returnAnimation))
        spine.state.addAnimation(0, returnAnimation, true, 0);

    return new Promise((resolve) => {
        entry.listener = {
            start() {},
            interrupt: () => resolve(),
            end() {},
            dispose() {},
            complete: () => resolve(),
            event() {}
        };
    });
}

async function playLayers(layers: SceneLayers, animations: LayerAnimations, returnAnimation: string | null): Promise<void> {
    const pending: Array<Promise<void>> = [];
    const requests: Array<[Spine | undefined, string | null]> = [
        [layers.foreground, animations.foregroundAnimation],
        [layers.background, animations.backgroundAnimation],
        [layers.role, animations.touchAnimation]
    ];

    for (const [spine, name] of requests)
    {
        if (!spine || !name)
            continue;

        const done = playOnLayer(spine, name, returnAnimation);
        if (done)
            pending.push(done);
    }

    return Promise.all(pending).then(() => undefined);
}

function pickOption(options: ActionOption[]): ActionOption | null {
    const valid = options.filter((option) => !option.parseWarning && (option.weight ?? 0) > 0);
    const total = valid.reduce((sum, option) => sum + (option.weight ?? 0), 0);

    if (total === 0)
        return null;

    const roll = Math.floor(Math.random() * total) + 1;
    let range = 0;

    for (const option of valid)
    {
        range += option.weight ?? 0;
        if (roll <= range)
            return option;
    }

    return null;
}

export function createSceneInteractions(skin: SkinRecord, layers: SceneLayers): SceneInteractions | null {
    const machine = skin.stateMachine;
    if (!machine)
        return null;

    const stateRows = machine.rows;
    const rows = new Map(skin.states.map((row) => [row.rowID, row]));
    let state = machine.initialState;

    function lineFor(id: number | null): ActorLine | null {
        return id === null ? null : skin.actorLines[String(id)] ?? null;
    }

    function tap(region: number): Reaction | null {
        const rowId = stateRows[state]?.[String(region)];
        const row = rowId === undefined ? undefined : rows.get(rowId);

        if (!row)
            return null;

        const option = pickOption(row.options);
        if (!option)
            return null;

        void playLayers(layers, option, option.switchAnimation ?? state);

        if (option.switchAnimation)
            state = option.switchAnimation;

        return { line: lineFor(option.actorLineID), state };
    }

    function playMenuEntry(entry: ActionMenuEntry) {
        const done = playLayers(layers, entry, entry.switchAnimation);

        if (entry.switchAnimation && entry.switchAnimation in stateRows)
            state = entry.switchAnimation;

        return { line: lineFor(entry.actorLineID), state, done };
    }

    return { currentState: () => state, tap, playMenuEntry };
}
