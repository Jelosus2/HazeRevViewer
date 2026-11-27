<script setup lang="ts">
import type { TextLanguage } from "@/types/localization";
import { textLanguages } from "@/types/localization";

import { onBeforeUnmount, onMounted, useTemplateRef, watch } from "vue";

const open = defineModel<boolean>("open", { required: true });
const textLanguage = defineModel<TextLanguage>("textLanguage", { required: true });

const dialog = useTemplateRef<HTMLDialogElement>("dialog");

function syncOpen() {
    const element = dialog.value;
    if (!element)
        return;

    if (open.value && !element.open)
        element.showModal();
    else if (!open.value && element.open)
        element.close();
}

function close() {
    dialog.value?.close();
    open.value = false;
}

function onBackdropClick(event: MouseEvent) {
    const element = dialog.value;
    if (!element || event.target !== element)
        return;

    const rect = element.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom)
        close();
}

watch(open, syncOpen, { flush: "post" });

onMounted(syncOpen);
onBeforeUnmount(() => dialog.value?.close());
</script>

<template>
    <Teleport to="body">
        <dialog
            ref="dialog"
            aria-labelledby="settings-title"
            class="m-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-xl border border-line bg-sidebar p-0 text-white shadow-2xl backdrop:bg-black/60"
            @cancel.prevent="close"
            @close="open = false"
            @click="onBackdropClick"
        >
            <div class="flex items-center justify-between gap-4 border-b border-line px-5 py-4">
                <h2 id="settings-title" class="text-lg font-semibold">
                    Settings
                </h2>
                <button
                    type="button"
                    autofocus
                    class="min-h-11 rounded px-3 py-1.5 text-sm text-muted hover:bg-hover hover:text-white focus-visible:outline-2 focus-visible:outline-focus"
                    @click="close"
                >
                    Close
                </button>
            </div>

            <div class="p-5">
                <label for="text-language" class="block text-sm font-medium">Text language</label>
                <select
                    id="text-language"
                    v-model="textLanguage"
                    aria-describedby="text-language-description"
                    class="mt-2 w-full rounded border border-line bg-control px-3 py-2 text-muted focus:border-focus focus:outline-none"
                >
                    <option v-for="language in textLanguages" :key="language.id" :value="language.id">
                        {{ language.label }}
                    </option>
                </select>
                <p id="text-language-description" class="mt-2 text-sm text-subtle">
                    Used for names, action labels and subtitles. Voices are Japanese. English comes from the game's English version; text it doesn't have yet is AI-translated from the Chinese and marked as AI-translated.
                </p>
            </div>
        </dialog>
    </Teleport>
</template>
