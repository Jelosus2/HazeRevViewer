<script setup lang="ts">
import type { SlotLayerGroup } from "@/types/layers";

import LayersIcon from "./icons/LayersIcon.vue";
import CloseIcon from "./icons/CloseIcon.vue";

import { computed, onBeforeUnmount, ref, useId, useTemplateRef } from "vue";

const props = defineProps<{ groups: SlotLayerGroup[] }>();

const emit = defineEmits<{
    toggle: [id: string, hidden: boolean];
    reset: [];
}>();

const dialog = useTemplateRef<HTMLDialogElement>("dialog");
const titleId = useId();
const panelId = useId();
const query = ref("");

const hiddenCount = computed(() => props.groups.reduce((sum, group) => sum + group.slots.filter((slot) => slot.hidden).length, 0));

const filtered = computed(() => {
    const search = query.value.trim().toLocaleLowerCase();

    return props.groups
        .map((group) => ({
            ...group,
            slots: group.slots.filter((slot) => `${group.name} ${slot.name}`.toLocaleLowerCase().includes(search))
        }))
        .filter((group) => group.slots.length);
});

function close() {
    dialog.value?.close();
}

function onBackdropClick(event: MouseEvent) {
    const element = dialog.value;
    if (!element || event.target !== element)
        return;

    const rect = element.getBoundingClientRect();

    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom)
        close();
}

onBeforeUnmount(close);
</script>

<template>
    <div>
        <button
            type="button"
            aria-label="Layers"
            aria-haspopup="dialog"
            :aria-controls="panelId"
            title="Layers"
            class="relative grid size-9 place-items-center rounded-lg border border-line bg-control/95 text-muted shadow-lg shadow-black/40 backdrop-blur hover:bg-hover hover:text-white focus-visible:outline-2 focus-visible:outline-focus"
            @click="dialog?.showModal()"
        >
            <LayersIcon class="size-5" aria-hidden="true" focusable="false" />
            <span
                v-if="hiddenCount"
                class="absolute -top-1.5 -right-1.5 min-w-4 rounded-full bg-focus px-1 text-[10px] leading-4 font-semibold text-page"
            >{{ hiddenCount }}</span>
        </button>

        <dialog
            :id="panelId"
            ref="dialog"
            :aria-labelledby="titleId"
            class="layers-dialog"
            @cancel.prevent="close"
            @click="onBackdropClick"
        >
            <header class="border-b border-line p-4">
                <div class="flex items-center justify-between gap-3">
                    <h2 :id="titleId" class="text-lg font-semibold">Layers</h2>
                    <button
                        type="button"
                        aria-label="Close layers"
                        class="grid size-9 place-items-center rounded-lg text-muted hover:bg-hover"
                        @click="close"
                    >
                        <CloseIcon class="size-5" aria-hidden="true" focusable="false" />
                    </button>
                </div>
                <input
                    v-model="query"
                    type="search"
                    aria-label="Search layers"
                    placeholder="Search layers"
                    class="mt-2 min-h-9 w-full rounded-lg border border-line bg-control px-3 text-sm text-white"
                >
                <p class="mt-3 text-xs leading-relaxed text-subtle">Untick a layer to hide it. Hidden layers stay hidden through every animation until you open another skin.</p>
            </header>

            <div class="min-h-0 overflow-y-auto overscroll-contain px-4 py-3">
                <p v-if="!filtered.length" role="status" class="py-4 text-sm text-muted">No matching layers.</p>

                <section v-for="group in filtered" :key="group.id" class="mb-5 last:mb-0">
                    <h3 class="mb-2 text-xs font-medium break-all text-focus">{{ group.name }}</h3>

                    <label
                        v-for="slot in group.slots"
                        :key="slot.id"
                        class="flex min-h-9 cursor-pointer items-center gap-3 border-b border-line/50 text-sm text-muted"
                    >
                        <input
                            type="checkbox"
                            :checked="!slot.hidden"
                            :aria-label="`Show ${slot.name}`"
                            class="size-4 shrink-0 accent-focus"
                            @change="emit('toggle', slot.id, !($event.target as HTMLInputElement).checked)"
                        >
                        <span class="break-all" :class="{ 'opacity-50': slot.hidden }">{{ slot.name }}</span>
                    </label>
                </section>
            </div>

            <footer class="flex items-center justify-between gap-3 border-t border-line p-4 text-sm">
                <span class="text-subtle">{{ hiddenCount }} hidden</span>
                <button
                    type="button"
                    :disabled="hiddenCount === 0"
                    class="min-h-9 rounded-lg px-3 text-muted hover:bg-hover disabled:opacity-40"
                    @click="emit('reset')"
                >Show all</button>
                <button type="button" class="min-h-9 rounded-lg bg-focus px-4 font-medium text-page" @click="close">Done</button>
            </footer>
        </dialog>
    </div>
</template>

<style scoped>
.layers-dialog {
    position: fixed;
    inset: 0;
    width: calc(100% - 2rem);
    height: min(60dvh, 34rem);
    min-height: min(22rem, calc(100dvh - 2rem));
    max-height: calc(100dvh - 2rem);
    margin: auto auto 1rem;
    overflow: hidden;
    padding: 0;
    border: 1px solid var(--color-line);
    border-radius: 18px;
    color: white;
    background: var(--color-sidebar);
    box-shadow: 0 18px 70px #0007;
}

.layers-dialog[open] {
    display: grid;
    grid-template-rows: auto minmax(0, 1fr) auto;
}

.layers-dialog::backdrop {
    background: #0002;
}

.layers-dialog :is(button, input):focus-visible {
    outline: 2px solid var(--color-focus);
    outline-offset: 2px;
}

@media (min-width: 640px) {
    .layers-dialog {
        width: min(23rem, calc(100% - 2rem));
        height: calc(100dvh - 2rem);
        margin: 1rem 1rem 1rem auto;
    }
}
</style>
