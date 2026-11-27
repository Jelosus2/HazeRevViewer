<script setup lang="ts">
const repositoryUrl = "https://github.com/Jelosus2/HazeRevViewer";
</script>

<template>
    <footer class="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-line bg-sidebar px-3 py-2 text-xs text-subtle lg:px-5">
        <p>Unofficial fan project. Game art, audio and trademarks belong to their respective owners.</p>
        <nav aria-label="Project links" class="flex gap-4">
            <a :href="repositoryUrl" target="_blank" rel="noopener noreferrer" class="hover:text-white">GitHub</a>
            <a :href="`${repositoryUrl}/issues`" target="_blank" rel="noopener noreferrer" class="hover:text-white">Report a bug</a>
        </nav>
    </footer>
</template>
