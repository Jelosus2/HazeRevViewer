<script setup lang="ts">
import ImageIcon from "./icons/ImageIcon.vue";

import { ref, watch } from "vue";

const props = defineProps<{
    src?: string;
}>();

const failed = ref(false);

watch(() => props.src, () => {
    failed.value = false;
});
</script>

<template>
    <div class="grid h-15 w-24 shrink-0 place-items-center overflow-hidden rounded-lg bg-stage">
        <img
            v-if="src && !failed"
            :src="src"
            alt=""
            loading="lazy"
            decoding="async"
            width="540"
            height="330"
            class="size-full object-cover"
            @error="failed = true"
        >
        <ImageIcon v-else class="size-6 text-subtle" aria-hidden="true" focusable="false" />
    </div>
</template>
