import type { TextLanguage } from "@/types/localization";
import { isTextLanguage } from "@/types/localization";

import { acceptHMRUpdate, defineStore } from "pinia";
import { ref, watch } from "vue";

const textLanguageKey = "hazerevviewer:text-language";

export const useSettingsStore = defineStore("settings", () => {
    const memory = new Map<string, string>();
    const storedLanguage = readStored(textLanguageKey);

    const textLanguage = ref<TextLanguage>(isTextLanguage(storedLanguage) ? storedLanguage : "zh-Hant");

    watch(textLanguage, (value) => writeStored(textLanguageKey, value), {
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
        textLanguage
    };
});

if (import.meta.hot)
    import.meta.hot.accept(acceptHMRUpdate(useSettingsStore, import.meta.hot));
