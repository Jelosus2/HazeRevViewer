<script setup lang="ts">
import type { Catalog, LayerName, Placement, PrefabNode, SkinRecord, StageName } from "@/data/types";

import { fetchJson } from "@/data/fetchData";
import { loadSkeleton } from "@/spine/loadSkeleton";
import { Application, Container } from "pixi.js";
import { Spine } from "@pixi-spine/runtime-3.8";
import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from "vue";

const props = withDefaults(defineProps<{
    skinId: number;
    stage?: StageName;
}>(), {
    stage: "home"
});

const LAYER_ORDER: LayerName[] = ["background", "role", "foreground"];

const host = ref<HTMLDivElement>();
const animations = ref<string[]>([]);
const selected = ref("");
const error = ref("");
const role = shallowRef<Spine>();

let app: Application | undefined;

function layerPlacement(skin: SkinRecord, layer: LayerName): Placement | null {
    if (layer === "role")
        return skin.placement.home;

    return skin.placement[layer];
}

function placementScale(placement: Placement, layer: LayerName): number {
    if (layer !== "role" && placement.flag !== null && placement.flag !== "0")
        return -placement.scale;

    return placement.scale;
}

async function buildNode(node: PrefabNode, isRoot: boolean, defaultState: string | null, spines: Spine[]): Promise<Container> {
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

        if (defaultState && skeletonData.findAnimation(defaultState))
            spine.state.setAnimation(0, defaultState, true);

        container.addChild(spine);
        spines.push(spine);
    }

    const children = (node.children ?? []).filter((child) => child.active);

    for (const child of children)
        container.addChild(await buildNode(child, false, defaultState, spines));

    return container;
}

async function build() {
    const [catalog, skin] = await Promise.all([
        fetchJson<Catalog>("catalog.json"),
        fetchJson<SkinRecord>(`skins/${props.skinId}.json`)
    ]);

    const stage = catalog.stages[props.stage];
    const world = new Container();

    for (const layer of LAYER_ORDER)
    {
        const prefab = skin.layers[layer]?.prefab;
        const placement = layerPlacement(skin, layer);

        if (!prefab || !placement)
            continue;

        const root = stage.roots[layer];
        const spines: Spine[] = [];
        const container = await buildNode(prefab, true, skin.defaultState, spines);

        container.position.set(root.x + placement.x * root.scale, -(root.y + placement.y * root.scale));
        container.scale.set(placementScale(placement, layer) * root.scale);
        world.addChild(container);

        const mainSpine = spines[0];

        if (layer === "role" && mainSpine)
        {
            role.value = mainSpine;
            animations.value = mainSpine.spineData.animations.map((animation) => animation.name);
            selected.value = skin.defaultState ?? animations.value[0] ?? "";
        }
    }

    const [frameWidth, frameHeight] = stage.frame;
    const fit = () => {
        world.scale.set(Math.min(app!.screen.width / frameWidth, app!.screen.height / frameHeight));
        world.position.set(app!.screen.width / 2, app!.screen.height / 2);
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
    <div class="relative h-screen w-full">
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
