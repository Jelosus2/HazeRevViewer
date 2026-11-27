<script setup lang="ts">
import type { LayerName, Placement, PrefabNode, SkinRecord, Stage, HomeRecord } from "@/data/types";

import { fetchJson } from "@/data/fetchData";
import { loadSkeleton } from "@/spine/loadSkeleton";
import { Application, Container, Graphics } from "pixi.js";
import { Spine } from "@pixi-spine/runtime-3.8";
import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from "vue";

const props = defineProps<{
    skinId: number;
    stage: Stage;
}>();

const LAYER_ORDER: LayerName[] = ["background", "role", "foreground"];
const FALLBACK_ANIMATION = "idle";

const host = ref<HTMLDivElement>();
const animations = ref<string[]>([]);
const selected = ref("");
const error = ref("");
const role = shallowRef<Spine>();

let app: Application | undefined;

interface ResolvedLayer {
    prefab: PrefabNode;
    placement: Placement;
    mirrorable: boolean;
}

function resolveLayer(skin: SkinRecord, home: HomeRecord | null, layer: LayerName): ResolvedLayer | null {
    if (layer === "role")
    {
        const prefab = skin.layers.role?.prefab;
        return prefab && skin.placement.home ? { prefab, placement: skin.placement.home, mirrorable: false } : null;
    }

    const own = skin.layers[layer]?.prefab;
    const ownPlacement = skin.placement[layer];

    if (own && ownPlacement)
        return { prefab: own, placement: ownPlacement, mirrorable: true };

    if (!skin.fallback[layer] || !home)
        return null;

    const prefab = home.layers[layer]?.prefab;
    const placement = home.placement[layer];

    return prefab && placement ? { prefab, placement, mirrorable: false } : null;
}

function placementScale(placement: Placement, mirrorable: boolean): number {
    if (mirrorable && placement.flag !== null && placement.flag !== "0")
        return -placement.scale;

    return placement.scale;
}

async function buildNode(node: PrefabNode, isRoot: boolean, animation: string, spines: Spine[]): Promise<Container> {
    const container = new Container();

    if (!isRoot && node.transform)
    {
        container.position.set(node.transform.position.x, -node.transform.position.y);
        container.scale.set(node.transform.scale.x, node.transform.scale.y);
    }

    if (node.spine?.skeleton)
    {
        const { index, skeletonData } = await loadSkeleton(node.spine.skeleton);
        const spine = new Spine(skeletonData);

        spine.scale.set(index.scale);
        spine.stateData.defaultMix = index.defaultMix;

        for (const mix of index.mixes)
            spine.stateData.setMix(mix.from, mix.to, mix.duration);

        const name = skeletonData.findAnimation(animation) ? animation : FALLBACK_ANIMATION;
        if (skeletonData.findAnimation(name))
            spine.state.setAnimation(0, name, true);

        container.addChild(spine);
        spines.push(spine);
    }

    const children = (node.children ?? []).filter((child) => child.active);

    for (const child of children)
        container.addChild(await buildNode(child, false, animation, spines));

    return container;
}

async function build() {
    const skin = await fetchJson<SkinRecord>(`skins/${props.skinId}.json`);
    const needsHome = skin.fallback.home !== null && (skin.fallback.background || skin.fallback.foreground);
    const home = needsHome ? await fetchJson<HomeRecord>(`homes/${skin.fallback.home}.json`) : null;
    const stage = props.stage;
    const world = new Container();

    for (const layer of LAYER_ORDER)
    {
        const resolved = resolveLayer(skin, home, layer);
        if (!resolved)
            continue;

        const root = stage.roots[layer];
        const spines: Spine[] = [];
        const container = await buildNode(resolved.prefab, true, skin.initialAnimations[layer], spines);

        container.position.set(root.x + resolved.placement.x * root.scale, -(root.y + resolved.placement.y * root.scale));
        container.scale.set(placementScale(resolved.placement, resolved.mirrorable) * root.scale);
        world.addChild(container);

        const mainSpine = spines[0];

        if (layer === "role" && mainSpine)
        {
            role.value = mainSpine;
            animations.value = mainSpine.spineData.animations.map((animation) => animation.name);
            selected.value = skin.initialAnimations.role;
        }
    }

    const [frameWidth, frameHeight] = stage.frame;
    const screenMask = new Graphics();

    world.addChild(screenMask);
    world.mask = screenMask;

    const fit = () => {
        const { width, height } = app!.screen;
        const visibleWidth = Math.min(Math.max(frameHeight * width / height, frameHeight * 2), frameWidth);

        world.scale.set(Math.min(width / visibleWidth, height / frameHeight));
        world.position.set(width / 2, height / 2);
        screenMask.clear()
            .beginFill(0xffffff)
            .drawRect(-visibleWidth / 2, -frameHeight / 2, visibleWidth, frameHeight)
            .endFill();
    };

    app!.renderer.on("resize", fit);
    fit();
    app!.stage.addChild(world);
}

watch(selected, (name) => {
    if (name && role.value)
        role.value.state.setAnimation(0, name, true);
});

onMounted(async () => {
    app = new Application({
        resizeTo: host.value,
        backgroundAlpha: 0,
        antialias: true,
        autoDensity: true,
        resolution: window.devicePixelRatio
    });

    host.value!.appendChild(app.view as HTMLCanvasElement);

    try
    {
        await build();
    }
    catch (cause)
    {
        error.value = String(cause);
    }
});

onBeforeUnmount(() => app?.destroy(true, { children: true }));
</script>

<template>
    <div class="relative">
        <div ref="host" class="absolute inset-0"></div>
        <select
            v-model="selected"
            class="absolute top-4 left-4 rounded border border-neutral-600 bg-neutral-900/80 px-2 py-1 text-sm text-neutral-100"
            :disabled="!animations.length"
        >
            <option v-for="name in animations" :key="name" :value="name">{{ name }}</option>
        </select>
        <p v-if="error" class="absolute bottom-4 left-4 text-sm text-red-400">{{ error }}</p>
    </div>
</template>
