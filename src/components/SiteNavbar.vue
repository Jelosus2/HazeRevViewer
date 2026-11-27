<script setup lang="ts">
import FolderIcon from "./icons/FolderIcon.vue";
import GearIcon from "./icons/GearIcon.vue";

defineProps<{ assetsOpen: boolean; }>();

const emit = defineEmits<{
    assets: [];
    settings: [];
}>();

function refreshSite() {
    window.location.reload();
}
</script>

<template>
    <header class="shrink-0 border-b border-line bg-sidebar px-3 py-2 lg:px-5 lg:py-3">
        <nav aria-label="Main navigation" class="flex flex-wrap items-center justify-between gap-2">
            <button
                type="button"
                aria-label="HazeRevViewer — refresh site"
                class="flex min-h-11 min-w-0 items-center rounded text-left text-sm font-bold tracking-tight focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus sm:text-2xl"
                @click="refreshSite"
            >
                <span class="whitespace-nowrap">
                    <span class="text-focus">Haze</span><span class="text-white">Rev</span><span class="font-medium text-muted">Viewer</span>
                </span>
            </button>

            <div class="ml-auto flex shrink-0 items-center gap-1">
                <button
                    type="button"
                    aria-label="Browse assets"
                    aria-haspopup="dialog"
                    aria-controls="asset-picker"
                    :aria-expanded="assetsOpen"
                    class="flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-lg px-2 text-sm text-muted hover:bg-hover hover:text-white focus-visible:outline-2 focus-visible:outline-focus lg:hidden"
                    @click="emit('assets')"
                >
                    <FolderIcon class="size-5" aria-hidden="true" focusable="false" />
                    <span class="hidden sm:inline">Assets</span>
                </button>
                <button
                    type="button"
                    aria-label="Settings"
                    aria-haspopup="dialog"
                    class="flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-lg px-2 text-sm text-muted transition-colors hover:bg-hover hover:text-white focus-visible:outline-2 focus-visible:outline-focus sm:px-3"
                    @click="emit('settings')"
                >
                    <GearIcon class="size-5 shrink-0" aria-hidden="true" focusable="false" />
                    <span class="hidden sm:inline">Settings</span>
                </button>
            </div>
        </nav>
    </header>
</template>
