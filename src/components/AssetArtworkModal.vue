<script setup lang="ts">
import type { ViewerArtwork } from "@/types/viewer";

import CloseIcon from "./icons/CloseIcon.vue";

import { useTemplateRef, watch } from "vue";

const artwork = defineModel<ViewerArtwork | null>("artwork", { required: true });
const dialog = useTemplateRef<HTMLDialogElement>("dialog");

watch(artwork, (value) => {
    const element = dialog.value;
    if (!element)
        return;

    if (value && !element.open)
        element.showModal();
    else if (!value && element.open)
        element.close();
}, { flush: "post" });
</script>

<template>
    <Teleport to="body">
        <dialog
            ref="dialog"
            :aria-label="artwork?.title ?? 'Artwork'"
            class="m-0 h-dvh max-h-none w-full max-w-none border-0 bg-black/90 text-white"
            @cancel.prevent="artwork = null"
            @close="artwork = null"
        >
            <div v-if="artwork" class="flex h-full min-h-0 flex-col gap-3 p-4" @click.self="artwork = null">
                <div class="flex shrink-0 items-center justify-between gap-3">
                    <h2 class="truncate font-semibold">{{ artwork.title }}</h2>
                    <button
                        type="button"
                        autofocus
                        aria-label="Close artwork"
                        class="grid size-11 place-items-center rounded-lg text-muted hover:bg-hover hover:text-white focus-visible:outline-2 focus-visible:outline-focus"
                        @click="artwork = null"
                    >
                        <CloseIcon class="size-5" aria-hidden="true" focusable="false" />
                    </button>
                </div>
                <img :src="artwork.src" :alt="artwork.title" class="min-h-0 flex-1 object-contain">
            </div>
        </dialog>
    </Teleport>
</template>
