<script setup lang="ts">
import type { ActionMenuEntry, ActorLine, HomeRecord, LayerName, Placement, PrefabNode, SkinRecord, Stage, StageRoot } from "@/data/types";
import type { SceneInteractions, SceneLayers } from "@/spine/sceneInteraction";
import type { VoicePlayer } from "@/audio/voicePlayer";

import SceneActionMenu from "./SceneActionMenu.vue";

import { fetchJson } from "@/data/fetchData";
import { loadSkeleton } from "@/spine/loadSkeleton";
import { createSceneInteractions } from "@/spine/sceneInteraction";
import { createVoicePlayer } from "@/audio/voicePlayer";
import { lineText } from "@/data/localizedText";
import { useSettingsStore } from "@/stores/settingsStore";
import { Application, Container, Graphics, Rectangle } from "pixi.js";
import { Spine } from "@pixi-spine/runtime-3.8";
import { onBeforeUnmount, onMounted, ref, shallowRef, watch, computed } from "vue";
import { storeToRefs } from "pinia";

const props = defineProps<{
    skinId: number;
    stage: Stage;
}>();

const LAYER_ORDER: LayerName[] = ["background", "role", "foreground"];
const FALLBACK_ANIMATION = "idle";
const HOTSPOT_COLOR = 0xffd166;

const host = ref<HTMLDivElement>();
const animations = ref<string[]>([]);
const selected = ref("");
const error = ref("");
const role = shallowRef<Spine>();
const scene = shallowRef<SceneInteractions | null>(null);
const menuEntries = shallowRef<ActionMenuEntry[]>([]);
const menuGroup = ref(1);
const playingEntry = ref<number | null>(null);
const currentState = ref("");
const { textLanguage } = storeToRefs(useSettingsStore());
const currentLine = shallowRef<ActorLine | null>(null);
const showHotspots = ref(false);
const showMenu = ref(true);
const voiceEnabled = ref(true);
const hasVoice = ref(false);

const hotspotOutlines = new Map<number, Graphics>();
const stateGroups = new Map<string, number>();

let app: Application | undefined;
let highlightedRegion: number | null = null;
let voice: VoicePlayer | null = null;

interface ResolvedLayer {
    prefab: PrefabNode;
    placement: Placement;
    mirrorable: boolean;
}

const subtitle = computed(() => lineText(currentLine.value, textLanguage.value));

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

async function playMenuEntry(entry: ActionMenuEntry) {
    if (!scene.value)
        return;

    const { line, state, done } = scene.value.playMenuEntry(entry);

    playingEntry.value = entry.id;
    currentState.value = state;
    highlightedRegion = entry.range !== 0 ? entry.range : null;

    refreshHotspots();
    showLine(line);

    await done;

    if (playingEntry.value !== entry.id)
        return;

    playingEntry.value = null;
    highlightedRegion = null;

    refreshHotspots();
    syncMenu(scene.value.currentState());
}

async function build() {
    const skin = await fetchJson<SkinRecord>(`skins/${props.skinId}.json`);

    if (skin.audio)
    {
        hasVoice.value = true;

        voice = createVoicePlayer(skin.audio);
        voice.setVolume(voiceEnabled.value ? 1 : 0);
    }

    const needsHome = skin.fallback.home !== null && (skin.fallback.background || skin.fallback.foreground);
    const home = needsHome ? await fetchJson<HomeRecord>(`homes/${skin.fallback.home}.json`) : null;
    const stage = props.stage;
    const world = new Container();
    const layerSpines: SceneLayers = {};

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
        if (mainSpine)
            layerSpines[layer] = mainSpine;

        if (layer === "role" && mainSpine)
        {
            role.value = mainSpine;
            animations.value = mainSpine.spineData.animations.map((animation) => animation.name);
            selected.value = skin.initialAnimations.role;
        }
    }

    const interactions = skin.newSystem ? createSceneInteractions(skin, layerSpines) : null;

    if (interactions)
    {
        for (const [group, state] of Object.entries(skin.actionMenuGroupStates))
            stateGroups.set(state, Number(group));

        scene.value = interactions;
        currentState.value = interactions.currentState();
        menuEntries.value = skin.actionMenu;

        syncMenu(currentState.value);
        world.addChild(buildHotspots(skin, stage.roots.role, stage.frame));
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


function refreshHotspots() {
    for (const [region, outline] of hotspotOutlines)
        outline.alpha = showHotspots.value || region === highlightedRegion ? 1 : 0;
}

function createHotspot(region: number, area: Rectangle): Graphics {
    const hotspot = new Graphics();

    hotspot.lineStyle(4, HOTSPOT_COLOR, 1)
        .beginFill(HOTSPOT_COLOR, 0.15)
        .drawRect(area.x, area.y, area.width, area.height)
        .endFill();

    hotspot.hitArea = area;
    hotspot.eventMode = "static";
    hotspot.cursor = "pointer";
    hotspot.alpha = 0;

    hotspot.on("pointertap", () => onTap(region));
    hotspotOutlines.set(region, hotspot);

    return hotspot;
}

function buildHotspots(skin: SkinRecord, root: StageRoot, frame: [number, number]): Container {
    const container = new Container();
    const hotspots = skin.hotspots.filter((hotspot) => !hotspot.parseWarning).sort((a, b) => a.region - b.region);

    if (!hotspots.length)
    {
        const [width, height] = frame;
        container.addChild(createHotspot(0, new Rectangle(-width / 2, -height / 2, width, height)));

        return container;
    }

    container.position.set(root.x, -root.y);
    container.scale.set(root.scale);

    for (const hotspot of hotspots)
    {
        const area = new Rectangle(hotspot.x - hotspot.width / 2, -hotspot.y - hotspot.height / 2, hotspot.width, hotspot.height);
        container.addChild(createHotspot(hotspot.region, area));
    }

    return container;
}

function showLine(line: ActorLine | null) {
    currentLine.value = line;

    void voice?.play(line?.audioCue ?? null, () => {
        if (currentLine.value === line)
            currentLine.value = null;
    });
}

function syncMenu(state: string) {
    const group = stateGroups.get(state);
    if (group !== undefined)
        menuGroup.value = group;
}

function onTap(region: number) {
    const reaction = scene.value?.tap(region);
    if (!reaction)
        return;

    currentState.value = reaction.state;
    syncMenu(reaction.state);
    showLine(reaction.line);
}

watch(selected, (name) => {
    if (name && role.value && !scene.value)
        role.value.state.setAnimation(0, name, true);
});

watch(showHotspots, refreshHotspots);
watch(voiceEnabled, (enabled) => voice?.setVolume(enabled ? 1 : 0));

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

onBeforeUnmount(() => {
    voice?.dispose();
    app?.destroy(true, { children: true });
});
</script>

<template>
    <div class="relative">
        <div ref="host" class="absolute inset-0"></div>

        <div class="absolute top-4 left-4 flex items-center gap-2">
            <select
                v-if="!scene"
                v-model="selected"
                class="rounded border border-neutral-600 bg-neutral-900/80 px-2 py-1 text-sm text-neutral-100"
                :disabled="!animations.length"
            >
                <option v-for="name in animations" :key="name" :value="name">{{ name }}</option>
            </select>
            <template v-else>
                <span class="rounded bg-sidebar/90 px-2 py-1 text-xs text-muted">State: {{ currentState }}</span>
                <label class="flex items-center gap-1 rounded bg-sidebar/90 px-2 py-1 text-xs text-muted">
                    <input v-model="showHotspots" type="checkbox">
                    Show hotspots
                </label>
                <label
                    v-if="menuEntries.length"
                    class="flex items-center gap-1 rounded bg-sidebar/90 px-2 py-1 text-xs text-muted"
                >
                    <input v-model="showMenu" type="checkbox">
                    Show actions
                </label>
                <label
                    v-if="hasVoice"
                    class="flex items-center gap-1 rounded bg-sidebar/90 px-2 py-1 text-xs text-muted"
                >
                    <input v-model="voiceEnabled" type="checkbox">
                    Voice
                </label>
            </template>
        </div>

        <SceneActionMenu
            v-if="scene && menuEntries.length && showMenu"
            class="absolute top-4 right-4 max-h-[70%]"
            :entries="menuEntries"
            :group="menuGroup"
            :playing-id="playingEntry"
            @play="playMenuEntry"
        />

        <p
            v-if="subtitle"
            class="absolute inset-x-4 bottom-4 mx-auto max-w-2xl rounded-lg bg-black/70 px-4 py-2 text-center text-sm whitespace-pre-line text-white"
        >{{ subtitle.text }}<span v-if="subtitle.ai" class="mt-1 block text-xs text-subtle">AI translation</span></p>
        <p v-if="error" class="absolute bottom-4 left-4 text-sm text-red-400">{{ error }}</p>
    </div>
</template>
