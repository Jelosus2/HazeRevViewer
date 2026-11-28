<script setup lang="ts">
import type { ActionMenuEntry, ActorLine, HomeRecord, LayerName, Placement, PrefabNode, SkinRecord, Stage, StageRoot } from "@/data/types";
import type { SceneInteractions, SceneLayers } from "@/spine/sceneInteraction";
import type { VoicePlayer } from "@/audio/voicePlayer";
import type { PanZoom } from "@/spine/panZoom";
import type { CharacterReactions } from "@/spine/characterReactions";

import MinusIcon from "./icons/MinusIcon.vue";
import PlusIcon from "./icons/PlusIcon.vue";
import FullscreenIcon from "./icons/FullscreenIcon.vue";
import SceneActionMenu from "./SceneActionMenu.vue";
import AudioControls from "./AudioControls.vue";

import { fetchJson } from "@/data/fetchData";
import { loadSkeleton } from "@/spine/loadSkeleton";
import { createSceneInteractions } from "@/spine/sceneInteraction";
import { createVoicePlayer } from "@/audio/voicePlayer";
import { lineText } from "@/data/localizedText";
import { useSettingsStore } from "@/stores/settingsStore";
import { createPanZoom, MAX_ZOOM, MIN_ZOOM, ZOOM_STEP } from "@/spine/panZoom";
import { createCharacterReactions } from "@/spine/characterReactions";
import { Application, Container, Graphics, Rectangle } from "pixi.js";
import { Spine } from "@pixi-spine/runtime-3.8";
import { onBeforeUnmount, onMounted, ref, shallowRef, watch, computed } from "vue";
import { storeToRefs } from "pinia";

const props = defineProps<{
    skinId: number;
    stage: Stage;
}>();

type HotspotMode = "hidden" | "action" | "always";

const LAYER_ORDER: LayerName[] = ["background", "role", "foreground"];
const FALLBACK_ANIMATION = "idle";
const HOTSPOT_COLOR = 0xffd166;
const CHIP_CLASS = "flex min-h-9 items-center gap-2 rounded-lg border border-line bg-control/95 px-3 text-sm text-muted shadow-lg shadow-black/40 backdrop-blur";
const HOTSPOT_MODES: Array<{ id: HotspotMode; label: string }> = [
    { id: "hidden", label: "Hidden" },
    { id: "action", label: "On action" },
    { id: "always", label: "Always" }
];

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
const { textLanguage, audioVolume, audioCaptions } = storeToRefs(useSettingsStore());
const currentLine = shallowRef<ActorLine | null>(null);
const hotspotMode = ref<HotspotMode>("action");
const showMenu = ref(true);
const hasVoice = ref(false);
const zoom = ref(1);
const stageRoot = ref<HTMLDivElement>();
const fullscreen = ref(false);
const fullscreenSupported = document.fullscreenEnabled;
const fullscreenMessage = ref("");
const characterReactions = shallowRef<CharacterReactions | null>(null);

const hotspotOutlines = new Map<number, Graphics>();
const stateGroups = new Map<string, number>();
const fittedFrame = { x: 0, y: 0 };

let app: Application | undefined;
let highlightedRegion: number | null = null;
let voice: VoicePlayer | null = null;
let viewRoot: Container | undefined;
let panZoom: PanZoom | null = null;
let fitScale = 1;

interface ResolvedLayer {
    prefab: PrefabNode;
    placement: Placement;
    mirrorable: boolean;
}

const subtitle = computed(() => lineText(currentLine.value, textLanguage.value));
const hotspotModes = computed(() => scene.value ? HOTSPOT_MODES : HOTSPOT_MODES.filter((mode) => mode.id !== "action"));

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
        voice.setVolume(audioVolume.value);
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
    }
    else if (role.value)
    {
        characterReactions.value = createCharacterReactions(skin, role.value);

        if (hotspotMode.value === "action")
            hotspotMode.value = "hidden";
    }

    if (interactions || characterReactions.value)
        world.addChild(buildHotspots(skin, stage.roots.role, stage.frame));

    const [frameWidth, frameHeight] = stage.frame;
    const screenMask = new Graphics();

    world.addChild(screenMask);
    world.mask = screenMask;

    const fit = () => {
        const { width, height } = app!.screen;
        const visibleWidth = Math.min(Math.max(frameHeight * width / height, frameHeight * 2), frameWidth);

        fitScale = Math.min(width / visibleWidth, height / frameHeight);
        fittedFrame.x = visibleWidth * fitScale;
        fittedFrame.y = frameHeight * fitScale;

        screenMask.clear()
            .beginFill(0xffffff)
            .drawRect(-visibleWidth / 2, -frameHeight / 2, visibleWidth, frameHeight)
            .endFill();
        panZoom?.clamp();
    };

    viewRoot = world;

    app!.renderer.on("resize", fit);
    fit();
    app!.stage.addChild(world);
}


function refreshHotspots() {
    const mode = hotspotMode.value;

    for (const [region, outline] of hotspotOutlines)
        outline.alpha = mode === "always" || (mode === "action" && region === highlightedRegion) ? 1 : 0;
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
    if (panZoom?.dragged)
        return;

    if (characterReactions.value)
    {
        const line = characterReactions.value.tap(region);
        if (line)
            showLine(line);

        return;
    }

    const reaction = scene.value?.tap(region);
    if (!reaction)
        return;

    currentState.value = reaction.state;

    syncMenu(reaction.state);
    showLine(reaction.line);
}

function applyView() {
    if (!app || !viewRoot || !panZoom)
        return;

    const { width, height } = app.screen;

    viewRoot.scale.set(fitScale * panZoom.zoom);
    viewRoot.position.set(width / 2 + panZoom.x, height / 2 + panZoom.y);

    zoom.value = panZoom.zoom;
}

function zoomStep(direction: 1 | -1) {
    panZoom?.zoomBy(direction > 0 ? ZOOM_STEP : 1 / ZOOM_STEP);
}

function resetView() {
    panZoom?.reset();
}

async function toggleFullscreen() {
    const root = stageRoot.value;
    if (!root)
        return;

    try
    {
        if (document.fullscreenElement === root)
            await document.exitFullscreen();
        else
            await root.requestFullscreen();
    }
    catch
    {
        fullscreenMessage.value = "Fullscreen is unavailable in this browser.";
    }
}

function onFullscreenChange() {
    fullscreen.value = document.fullscreenElement === stageRoot.value;
    fullscreenMessage.value = "";
}

watch(selected, (name) => {
    if (name && role.value && !scene.value)
        role.value.state.setAnimation(0, name, true);
});

watch(hotspotMode, refreshHotspots);
watch(audioVolume, (volume) => voice?.setVolume(volume));

onMounted(async () => {
    document.addEventListener("fullscreenchange", onFullscreenChange);

    app = new Application({
        resizeTo: host.value,
        backgroundAlpha: 0,
        antialias: true,
        autoDensity: true,
        resolution: window.devicePixelRatio
    });

    const canvas = app.view as HTMLCanvasElement;

    host.value!.appendChild(canvas);
    panZoom = createPanZoom(canvas, () => fittedFrame, applyView);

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
    document.removeEventListener("fullscreenchange", onFullscreenChange);
    panZoom?.dispose();
    voice?.dispose();
    app?.destroy(true, { children: true });
});
</script>

<template>
    <div ref="stageRoot" class="canvas-stage relative">
        <div
            ref="host"
            class="absolute inset-0 touch-none"
            :class="{ 'cursor-grab active:cursor-grabbing': zoom > 1 }"
        ></div>

        <div class="absolute top-3 left-3 flex flex-wrap items-center gap-2">
            <select
                v-if="!scene"
                v-model="selected"
                :class="CHIP_CLASS"
                class="text-white focus:border-focus focus:outline-none"
                :disabled="!animations.length"
            >
                <option v-for="name in animations" :key="name" :value="name">{{ name }}</option>
            </select>
            <template v-if="scene || characterReactions">
                <label :class="CHIP_CLASS">
                    Hotspots
                    <select
                        v-model="hotspotMode"
                        class="cursor-pointer rounded bg-control text-white focus-visible:outline-2 focus-visible:outline-focus"
                    >
                        <option v-for="mode in hotspotModes" :key="mode.id" :value="mode.id">{{ mode.label }}</option>
                    </select>
                </label>
                <label
                    v-if="menuEntries.length"
                    :class="CHIP_CLASS"
                    class="cursor-pointer hover:bg-hover"
                >
                    <input v-model="showMenu" type="checkbox" class="size-4">
                    Show actions
                </label>
                <AudioControls
                    v-model:volume="audioVolume"
                    v-model:captions="audioCaptions"
                    :voice="hasVoice"
                />
            </template>
            <div
                :class="CHIP_CLASS"
                class="gap-0 px-1"
                title="Drag to pan, scroll or pinch to zoom"
            >
                <button
                    type="button"
                    aria-label="Zoom out"
                    class="flex size-7 items-center justify-center rounded hover:bg-hover hover:text-white focus-visible:outline-2 focus-visible:outline-focus disabled:opacity-40 disabled:hover:bg-transparent"
                    :disabled="zoom <= MIN_ZOOM"
                    @click="zoomStep(-1)"
                >
                    <MinusIcon class="size-4" aria-hidden="true" focusable="false" />
                </button>
                <button
                    type="button"
                    aria-label="Reset view"
                    class="h-7 min-w-14 rounded px-1 tabular-nums hover:bg-hover hover:text-white focus-visible:outline-2 focus-visible:outline-focus"
                    @click="resetView"
                >{{ Math.round(zoom * 100) }}%</button>
                <button
                    type="button"
                    aria-label="Zoom in"
                    class="flex size-7 items-center justify-center rounded hover:bg-hover hover:text-white focus-visible:outline-2 focus-visible:outline-focus disabled:opacity-40 disabled:hover:bg-transparent"
                    :disabled="zoom >= MAX_ZOOM"
                    @click="zoomStep(1)"
                >
                    <PlusIcon class="size-4" aria-hidden="true" focusable="false" />
                </button>
            </div>
            <button
                v-if="fullscreenSupported"
                type="button"
                :aria-label="fullscreen ? 'Exit fullscreen' : 'Enter fullscreen'"
                :title="fullscreen ? 'Exit fullscreen' : 'Fullscreen'"
                class="grid size-9 place-items-center rounded-lg border border-line bg-control/95 text-muted shadow-lg shadow-black/40 backdrop-blur hover:bg-hover hover:text-white focus-visible:outline-2 focus-visible:outline-focus"
                @click="toggleFullscreen"
            >
                <FullscreenIcon :fullscreen="fullscreen" class="size-5" aria-hidden="true" focusable="false" />
            </button>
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
            v-if="subtitle && audioCaptions"
            class="absolute inset-x-4 bottom-4 mx-auto max-w-2xl rounded-lg bg-black/70 px-4 py-2 text-center text-sm whitespace-pre-line text-white"
        >{{ subtitle.text }}<span v-if="subtitle.ai" class="mt-1 block text-xs text-subtle">AI translation</span></p>
        <p v-if="error" class="absolute bottom-4 left-4 text-sm text-red-400">{{ error }}</p>
        <p
            v-if="fullscreenMessage"
            role="status"
            class="pointer-events-none absolute inset-x-4 top-16 z-30 text-center text-sm text-white"
        >{{ fullscreenMessage }}</p>
    </div>
</template>

<style scoped>
.canvas-stage:fullscreen {
    width: 100vw;
    height: 100dvh;
    min-height: 0;
    margin: 0;
    border: 0;
    border-radius: 0;
    background: black;
}

.canvas-stage::backdrop {
    background: black;
}
</style>
