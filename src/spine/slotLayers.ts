import type { LayerName } from "@/data/types";
import type { SlotLayerGroup, SlotPick } from "@/types/layers";
import type { Container, Graphics, IPointData, SimpleMesh, Sprite, Texture } from "pixi.js";
import type { Slot, Spine } from "@pixi-spine/runtime-3.8";

import { MeshAttachment, RegionAttachment } from "@pixi-spine/runtime-3.8";
import { Point } from "pixi.js";

const ALPHA_THRESHOLD = 0.1;
const OUTLINE_COLOR = 0xffd166;

const LAYER_LABELS: Record<LayerName, string> = {
    background: "Background",
    role: "Character",
    foreground: "Foreground"
};

export interface SceneSpine {
    layer: LayerName;
    name: string;
    spine: Spine;
}

export interface SlotLayers {
    groups: () => SlotLayerGroup[];
    setHidden: (id: string, hidden: boolean) => void;
    reset: () => void;
    pick: (point: IPointData) => SlotPick[];
    drawOutline: (id: string, graphics: Graphics) => boolean;
}

interface SlotRef {
    id: string;
    name: string;
    group: string;
    spine: Spine;
    slot: Slot;
    container: Container;
}

interface SlotVisuals {
    currentSprite?: Sprite | null;
    currentMesh?: SimpleMesh | null;
}

const tempPoint = new Point();
const sampler = document.createElement("canvas");
const samplerContext = sampler.getContext("2d", { willReadFrequently: true });

sampler.width = 1;
sampler.height = 1;

function hasImage(spine: Spine, index: number): boolean {
    return spine.spineData.skins.some((skin) => Object.values(skin.attachments[index] ?? {})
        .some((attachment) => attachment instanceof RegionAttachment || attachment instanceof MeshAttachment));
}

function at(values: ArrayLike<number>, index: number): number {
    return values[index] ?? 0;
}

function sampleAlpha(texture: Texture, u: number, v: number): number {
    if (!(u >= 0 && u <= 1 && v >= 0 && v <= 1))
        return 0;

    const base = texture.baseTexture;
    const source = (base.resource as { source?: CanvasImageSource } | null)?.source;

    if (!source || !samplerContext)
        return 1;

    const uvs = texture._uvs;
    const x = (1 - u) * (1 - v) * uvs.x0 + u * (1 - v) * uvs.x1 + u * v * uvs.x2 + (1 - u) * v * uvs.x3;
    const y = (1 - u) * (1 - v) * uvs.y0 + u * (1 - v) * uvs.y1 + u * v * uvs.y2 + (1 - u) * v * uvs.y3;
    const pixelX = Math.min(Math.floor(x * base.realWidth), base.realWidth - 1);
    const pixelY = Math.min(Math.floor(y * base.realHeight), base.realHeight - 1);

    samplerContext.clearRect(0, 0, 1, 1);
    samplerContext.drawImage(source, pixelX, pixelY, 1, 1, 0, 0, 1, 1);

    return (samplerContext.getImageData(0, 0, 1, 1).data[3] ?? 0) / 255;
}

function spriteAlpha(sprite: Sprite, point: IPointData): number {
    const texture = sprite.texture;
    const local = sprite.worldTransform.applyInverse(point, tempPoint);
    const { orig, trim } = texture;

    let x = local.x + sprite.anchor.x * orig.width;
    let y = local.y + sprite.anchor.y * orig.height;
    let width = orig.width;
    let height = orig.height;

    if (trim)
    {
        x -= trim.x;
        y -= trim.y;
        width = trim.width;
        height = trim.height;
    }

    return sampleAlpha(texture, x / width, y / height) * sprite.worldAlpha;
}

function spriteCorners(sprite: Sprite): number[] {
    const { orig, trim } = sprite.texture;

    let left = -sprite.anchor.x * orig.width;
    let top = -sprite.anchor.y * orig.height;
    let width = orig.width;
    let height = orig.height;

    if (trim)
    {
        left += trim.x;
        top += trim.y;
        width = trim.width;
        height = trim.height;
    }

    const corners: Array<[number, number]> = [[left, top], [left + width, top], [left + width, top + height], [left, top + height]];
    const points: number[] = [];

    for (const [x, y] of corners)
    {
        const global = sprite.worldTransform.apply({ x, y }, tempPoint);
        points.push(global.x, global.y);
    }

    return points;
}

function barycentric(point: IPointData, vertices: ArrayLike<number>, a: number, b: number, c: number): [number, number, number] | null {
    const x0 = at(vertices, a), y0 = at(vertices, a + 1);
    const x1 = at(vertices, b), y1 = at(vertices, b + 1);
    const x2 = at(vertices, c), y2 = at(vertices, c + 1);
    const denominator = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2);

    if (denominator === 0)
        return null;

    const wa = ((y1 - y2) * (point.x - x2) + (x2 - x1) * (point.y - y2)) / denominator;
    const wb = ((y2 - y0) * (point.x - x2) + (x0 - x2) * (point.y - y2)) / denominator;
    const wc = 1 - wa - wb;

    return wa >= 0 && wb >= 0 && wc >= 0 ? [wa, wb, wc] : null;
}

function meshAlpha(mesh: SimpleMesh, point: IPointData): number {
    const local = mesh.worldTransform.applyInverse(point, tempPoint);
    const vertices = mesh.vertices;
    const uvs = mesh.uvBuffer.data as ArrayLike<number>;
    const indices = mesh.geometry.indexBuffer.data as ArrayLike<number>;

    let best = 0;

    for (let i = 0; i + 2 < indices.length && best < 1; i += 3)
    {
        const a = at(indices, i) * 2;
        const b = at(indices, i + 1) * 2;
        const c = at(indices, i + 2) * 2;
        const weights = barycentric(local, vertices, a, b, c);

        if (!weights)
            continue;

        const [wa, wb, wc] = weights;
        const u = wa * at(uvs, a) + wb * at(uvs, b) + wc * at(uvs, c);
        const v = wa * at(uvs, a + 1) + wb * at(uvs, b + 1) + wc * at(uvs, c + 1);

        best = Math.max(best, sampleAlpha(mesh.texture, u, v));
    }

    return best * mesh.worldAlpha;
}

function slotAlpha(ref: SlotRef, point: IPointData): number {
    if (!ref.container.visible)
        return 0;

    const attachment = ref.slot.getAttachment();
    const visuals = ref.slot as unknown as SlotVisuals;

    if (attachment instanceof RegionAttachment && visuals.currentSprite)
        return spriteAlpha(visuals.currentSprite, point);

    if (attachment instanceof MeshAttachment && visuals.currentMesh)
        return meshAlpha(visuals.currentMesh, point);

    return 0;
}

export function createSlotLayers(spines: SceneSpine[]): SlotLayers {
    const entries = spines.map((entry, spineIndex) => {
        const group = `${LAYER_LABELS[entry.layer]} · ${entry.name}`;
        const slots: SlotRef[] = entry.spine.skeleton.slots.flatMap((slot, index) => {
            const container = entry.spine.slotContainers[index];
            if (!container || !hasImage(entry.spine, index))
                return [];

            return [{ id: `${spineIndex}:${index}`, name: slot.data.name, group, spine: entry.spine, slot, container }];
        });

        return { id: String(spineIndex), name: group, spine: entry.spine, slots };
    });

    const byId = new Map(entries.flatMap((entry) => entry.slots.map((ref) => [ref.id, ref] as const)));
    const bySpine = new Map(entries.map((entry) => [entry.spine, new Map(entry.slots.map((ref) => [ref.slot, ref]))]));

    function groups(): SlotLayerGroup[] {
        return entries
            .filter((entry) => entry.slots.length)
            .map((entry) => ({
                id: entry.id,
                name: entry.name,
                slots: entry.slots.map((ref) => ({ id: ref.id, name: ref.name, hidden: !ref.container.renderable }))
            }));
    }

    function setHidden(id: string, hidden: boolean) {
        const ref = byId.get(id);
        if (ref)
            ref.container.renderable = !hidden;
    }

    function reset() {
        for (const ref of byId.values())
            ref.container.renderable = true;
    }

    function pick(point: IPointData): SlotPick[] {
        const picks: SlotPick[] = [];

        for (const entry of [...entries].reverse())
        {
            if (!entry.spine.worldVisible)
                continue;

            const refs = bySpine.get(entry.spine);

            for (const slot of [...entry.spine.skeleton.drawOrder].reverse())
            {
                const ref = refs?.get(slot);
                if (!ref || slotAlpha(ref, point) < ALPHA_THRESHOLD)
                    continue;

                const hidden = !ref.container.renderable;

                picks.push({ id: ref.id, name: ref.name, group: ref.group, hidden });

                if (!hidden)
                    return picks;
            }
        }

        return picks;
    }

    function drawOutline(id: string, graphics: Graphics): boolean {
        const ref = byId.get(id);
        if (!ref || !ref.container.visible)
            return false;

        const attachment = ref.slot.getAttachment();
        const visuals = ref.slot as unknown as SlotVisuals;
        const points: number[] = [];

        if (attachment instanceof RegionAttachment && visuals.currentSprite)
        {
            visuals.currentSprite.calculateVertices();
            points.push(...spriteCorners(visuals.currentSprite));
        }
        else if (attachment instanceof MeshAttachment && visuals.currentMesh)
        {
            const mesh = visuals.currentMesh;
            const vertices = mesh.vertices;

            for (let i = 0; i + 1 < attachment.hullLength; i += 2)
            {
                const global = mesh.worldTransform.apply({ x: at(vertices, i), y: at(vertices, i + 1) }, tempPoint);
                points.push(global.x, global.y);
            }
        }

        if (points.length < 6)
            return false;

        graphics.clear()
            .lineStyle({ width: 2, color: OUTLINE_COLOR, alpha: 1 })
            .drawPolygon(points);

        return true;
    }

    return { groups, setHidden, reset, pick, drawOutline };
}
