import type { TextLanguage } from "@/types/localization";
import type { HotspotMode } from "@/types/viewer";
import { isTextLanguage } from "@/types/localization";
import { isHotspotMode } from "@/types/viewer";

import { acceptHMRUpdate, defineStore } from "pinia";
import { ref, watch } from "vue";

const textLanguageKey = "hazerevviewer:text-language";
const audioVolumeKey = "hazerevviewer:audio-volume";
const audioCaptionsKey = "hazerevviewer:audio-captions";
const hotspotModeKey = "hazerevviewer:hotspot-mode";

export const useSettingsStore = defineStore("settings", () => {
    const memory = new Map<string, string>();
    const storedLanguage = readStored(textLanguageKey);
    const storedVolume = readStored(audioVolumeKey);
    const parsedVolume = storedVolume === null ? 1 : Number(storedVolume);
    const initialVolume = Number.isFinite(parsedVolume) ? Math.max(0, Math.min(1, parsedVolume)) : 1;
    const storedHotspotMode = readStored(hotspotModeKey);

    const textLanguage = ref<TextLanguage>(isTextLanguage(storedLanguage) ? storedLanguage : "en");
    const audioVolume = ref(initialVolume);
    const audioCaptions = ref(readStored(audioCaptionsKey) !== "false");
    const hotspotMode = ref<HotspotMode>(isHotspotMode(storedHotspotMode) ? storedHotspotMode : "action");

    watch(textLanguage, (value) => writeStored(textLanguageKey, value), {
        immediate: true,
        flush: "sync"
    });

    watch([audioVolume, audioCaptions], ([volume, captions]) => {
        writeStored(audioVolumeKey, String(volume));
        writeStored(audioCaptionsKey, String(captions));
    }, { immediate: true, flush: "sync" });

    watch(hotspotMode, (value) => writeStored(hotspotModeKey, value), {
        immediate: true,
        flush: "sync"
    });

    function readStored(key: string): string | null {
        try
        {
            return window.localStorage.getItem(key) ?? memory.get(key) ?? null;
        }
        catch
        {
            return memory.get(key) ?? null;
        }
    }

    function writeStored(key: string, value: string) {
        memory.set(key, value);

        try
        {
            window.localStorage.setItem(key, value);
        }
        catch {}
    }

    return {
        textLanguage,
        audioVolume,
        audioCaptions,
        hotspotMode
    };
});

if (import.meta.hot)
    import.meta.hot.accept(acceptHMRUpdate(useSettingsStore, import.meta.hot));
