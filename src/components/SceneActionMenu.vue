<script setup lang="ts">
import type { ActionMenuEntry } from "@/data/types";

import { menuLabel } from "@/data/localizedText";
import { useSettingsStore } from "@/stores/settingsStore";
import { storeToRefs } from "pinia";
import { computed } from "vue";

const props = defineProps<{
    entries: ActionMenuEntry[];
    group: number;
    playingId: number | null;
}>();

const { textLanguage } = storeToRefs(useSettingsStore());

const emit = defineEmits<{
    play: [entry: ActionMenuEntry];
}>();

const groupEntries = computed(() => props.entries.filter((entry) => entry.stateID === props.group));
</script>

<template>
    <div class="flex w-56 flex-col overflow-hidden rounded-lg border border-line bg-sidebar/90 text-sm">
        <h2 class="shrink-0 border-b border-line px-3 py-2 font-semibold">Actions</h2>
        <ul class="min-h-0 flex-1 space-y-1 overflow-y-auto p-2">
            <li v-for="entry in groupEntries" :key="entry.id">
                <button
                    type="button"
                    :aria-pressed="playingId === entry.id"
                    :class="playingId === entry.id ? 'bg-selected text-white' : 'text-muted hover:bg-hover'"
                    class="min-h-9 w-full rounded px-3 py-1 text-left focus-visible:outline-2 focus-visible:outline-focus"
                    @click="emit('play', entry)"
                >{{ menuLabel(entry, textLanguage) }}</button>
            </li>
        </ul>
    </div>
</template>
