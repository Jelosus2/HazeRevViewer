<script setup lang="ts">
import type { SlotPick } from "@/types/layers";

import { computed } from "vue";

const props = defineProps<{
    picks: SlotPick[];
    x: number;
    y: number;
}>();

const emit = defineEmits<{
    toggle: [id: string, hidden: boolean];
    close: [];
}>();

const position = computed(() => ({
    left: `clamp(0.75rem, ${props.x + 12}px, calc(100% - 17rem))`,
    top: `clamp(3.5rem, ${props.y + 12}px, calc(100% - 12rem))`
}));
</script>

<template>
    <div
        role="dialog"
        aria-label="Layer under the pointer"
        class="absolute z-20 w-64 rounded-lg border border-line bg-control/95 p-2 text-sm shadow-lg shadow-black/40 backdrop-blur"
        :style="position"
        @keydown.escape="emit('close')"
    >
        <p v-if="!picks.length" class="px-2 py-1 text-muted">No layer here.</p>
        <ul v-else class="space-y-1">
            <li v-for="pick in picks" :key="pick.id" class="flex items-center gap-2 rounded px-2 py-1">
                <div class="min-w-0 flex-1">
                    <p class="truncate text-white" :title="pick.name">{{ pick.name }}</p>
                    <p class="truncate text-xs text-subtle">{{ pick.group }}{{ pick.hidden ? " · hidden" : "" }}</p>
                </div>
                <button
                    type="button"
                    class="min-h-8 shrink-0 rounded-lg px-3 hover:bg-hover focus-visible:outline-2 focus-visible:outline-focus"
                    :class="pick.hidden ? 'text-focus' : 'text-white'"
                    @click="emit('toggle', pick.id, !pick.hidden)"
                >{{ pick.hidden ? "Show" : "Hide" }}</button>
            </li>
        </ul>
        <button
            type="button"
            class="mt-1 min-h-8 w-full rounded-lg text-muted hover:bg-hover focus-visible:outline-2 focus-visible:outline-focus"
            @click="emit('close')"
        >Cancel</button>
    </div>
</template>
