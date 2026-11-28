<script setup lang="ts">
import type { Catalog } from "./data/types";
import type { ViewerArtwork, ViewerCategory } from "./types/viewer";
import { viewerCategories } from "./types/viewer";

import AssetArtworkModal from "./components/AssetArtworkModal.vue";
import AssetPicker from "./components/AssetPicker.vue";
import AssetSidebar from "./components/AssetSidebar.vue";
import SiteFooter from "./components/SiteFooter.vue";
import SiteNavbar from "./components/SiteNavbar.vue";
import SpineCanvas from "./components/SpineCanvas.vue";
import SettingsModal from "./components/SettingsModal.vue";

import { fetchJson } from "./data/fetchData";
import { buildViewerCatalog } from "./data/buildViewerCatalog";
import { useSettingsStore } from "./stores/settingsStore";
import { computed, onMounted, ref, shallowRef } from "vue";

const data = shallowRef<Catalog | null>(null);
const artwork = shallowRef<ViewerArtwork | null>(null);
const category = ref<ViewerCategory>("characters");
const selectedItemId = ref<string | null>(null);
const loading = ref(true);
const errorMessage = ref("");
const assetsOpen = ref(false);
const settingsOpen = ref(false);

const settingsStore = useSettingsStore();

const catalog = computed(() => buildViewerCatalog(data.value, settingsStore.textLanguage));
const selectedItem = computed(() => catalog.value[category.value].find((item) => item.id === selectedItemId.value));
const categoryLabel = computed(() => viewerCategories.find((item) => item.id === category.value)?.label ?? "Assets");

function chooseItem(id: string | null) {
    selectedItemId.value = id;
}

function chooseCategory(next: ViewerCategory) {
    if (category.value === next)
        return;

    category.value = next;
    chooseItem(null);
}

onMounted(async () => {
    try
    {
        data.value = await fetchJson<Catalog>("catalog.json");
    }
    catch (error)
    {
        errorMessage.value = error instanceof Error ? error.message : String(error);
    }
    finally
    {
        loading.value = false;
    }
});
</script>

<template>
    <div class="flex h-dvh min-h-0 flex-col overflow-hidden bg-page text-white">
        <SiteNavbar :assets-open="assetsOpen" @assets="assetsOpen = true" @settings="settingsOpen = true" />

        <main class="flex min-h-0 flex-1">
            <AssetSidebar
                class="hidden lg:flex"
                :catalog="catalog"
                :category="category"
                :selected-id="selectedItemId"
                :loading="loading"
                @category="chooseCategory"
                @select="chooseItem"
                @artwork="artwork = $event"
            />

            <section class="flex min-h-0 min-w-0 flex-1 flex-col p-3 lg:p-5 [@media(max-height:480px)]:p-2">
                <div class="min-w-0 shrink-0 [@media(max-height:480px)]:hidden">
                    <h1 class="truncate text-xl font-bold lg:text-2xl">
                        {{ selectedItem?.name ?? "HazeRevViewer — Haze Reverb Viewer" }}
                    </h1>
                    <p v-if="selectedItem" class="mt-1 hidden text-sm text-subtle lg:block">
                        {{ selectedItem.detail }}
                    </p>
                </div>

                <SpineCanvas
                    v-if="selectedItem && data"
                    :key="selectedItem.id"
                    class="mt-3 min-h-0 flex-1 overflow-hidden rounded-xl border border-line bg-stage lg:mt-5 [@media(max-height:480px)]:mt-0"
                    :skin-id="selectedItem.skinId"
                    :stage="data.stages.home"
                />
                <div
                    v-else
                    role="status"
                    class="mt-3 grid min-h-0 flex-1 place-items-center rounded-xl border border-line bg-stage p-6 text-center text-muted lg:mt-5 [@media(max-height:480px)]:mt-0"
                >
                    <p v-if="loading">Loading catalog...</p>
                    <p v-else-if="errorMessage" class="text-red-300">
                        {{ errorMessage }}
                    </p>
                    <div v-else>
                        <p>Choose an asset from {{ categoryLabel }}.</p>
                        <button
                            type="button"
                            class="mt-4 min-h-11 rounded-lg bg-selected px-4 py-2 text-white focus-visible:outline-2 focus-visible:outline-focus lg:hidden"
                            @click="assetsOpen = true"
                        >Browse assets</button>
                    </div>
                </div>
            </section>
        </main>

        <SiteFooter />

        <AssetPicker
            v-model:open="assetsOpen"
            :catalog="catalog"
            :category="category"
            :selected-id="selectedItemId"
            :loading="loading"
            @category="chooseCategory"
            @select="chooseItem"
            @artwork="artwork = $event"
        />

        <AssetArtworkModal v-model:artwork="artwork" />

        <SettingsModal
            v-model:open="settingsOpen"
            v-model:text-language="settingsStore.textLanguage"
        />
    </div>
</template>
