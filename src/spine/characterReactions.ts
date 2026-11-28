import type { ActorLine, SkinRecord } from "@/data/types";
import type { Spine } from "@pixi-spine/runtime-3.8";

const TOUCH = 5;

const ROLE_FAVOR = 1;
const CG_STATUS = 14;
const TOUCH_AREA = 15;

const DRESSED_IDLE = 91;
const DRESSED_TOUCH = 92;
const UNDRESSING = 93;
const UNDRESSED_IDLE = 94;
const UNDRESSED_TOUCH = 95;
const DRESSING = 96;

const AFFECTION = 2000;

export interface CharacterReactions {
    tap: (region: number) => ActorLine | null;
}

interface Candidate {
    line: ActorLine;
    weight: number;
}

interface Condition {
    type: number;
    region: number;
    threshold: number;
    weight: number;
}

function parseCondition(condition: string | null | undefined): Condition {
    const [type, value, threshold, weight] = (condition ?? "0").split("_");

    return {
        type: Number(type),
        region: Number(value),
        threshold: Number(threshold),
        weight: Number(weight) * 1000
    };
}

function pick(candidates: Candidate[]): ActorLine | null {
    const total = candidates.reduce((sum, candidate) => sum + candidate.weight, 0);
    if (total <= 0)
        return null;

    let roll = Math.random() * total;

    for (const candidate of candidates)
    {
        roll -= candidate.weight;
        if (roll < 0)
            return candidate.line;
    }

    return candidates.at(-1)?.line ?? null;
}

export function createCharacterReactions(skin: SkinRecord, role: Spine): CharacterReactions {
    const lines = Object.values(skin.actorLines);

    let undressed = false;

    function idleAnimation(): string {
        return undressed ? "idle2" : "idle";
    }

    function fitsDress(line: ActorLine): boolean {
        if (undressed)
            return line.readType === UNDRESSED_TOUCH || line.readType === DRESSING;

        return line.readType === DRESSED_TOUCH || line.readType === UNDRESSING;
    }

    function matches(line: ActorLine, condition: Condition, region: number): boolean {
        if (region !== 0)
        {
            if (line.interactionType !== TOUCH || condition.region !== region)
                return false;

            return condition.type === TOUCH_AREA || (condition.type === CG_STATUS && fitsDress(line));
        }

        if (condition.type === CG_STATUS)
            return fitsDress(line);

        if (line.interactionType !== TOUCH || condition.type !== ROLE_FAVOR)
            return false;

        if (line.readType === DRESSED_IDLE)
            return !undressed;

        if (line.readType === UNDRESSED_IDLE)
            return undressed;

        return true;
    }

    function candidatesFor(region: number): Candidate[] {
        const candidates: Candidate[] = [];

        for (const line of lines)
        {
            const condition = parseCondition(line.condition);

            if (!matches(line, condition, region) || !(condition.threshold <= AFFECTION) || !(condition.weight > 0))
                continue;

            candidates.push({ line, weight: condition.weight });
        }

        return candidates;
    }

    function isIdle(): boolean {
        return role.state.tracks[0]?.animation?.name === idleAnimation();
    }

    function tap(region: number): ActorLine | null {
        if (!isIdle())
            return null;

        const line = pick(candidatesFor(region));
        if (!line)
            return null;

        if (line.readType === UNDRESSING)
            undressed = true;
        else if (line.readType === DRESSING)
            undressed = false;

        const animation = line.animation;
        const returnAnimation = idleAnimation();

        if (animation && animation !== "0" && animation !== "idle" && animation !== "idle2" && role.spineData.findAnimation(animation))
        {
            role.state.setAnimation(0, animation, false);

            if (role.spineData.findAnimation(returnAnimation))
                role.state.addAnimation(0, returnAnimation, true, 0);
        }

        return line;
    }

    return { tap };
}
