import type { SkinAudio } from "@/data/types";

import { DATA_ROOT, fetchOk } from "@/data/fetchData";
import { isMobile } from "@/device";

export interface VoicePlayer {
    play: (cue: string | null, onEnd?: () => void) => Promise<void>;
    stop: () => void;
    setVolume: (volume: number) => void;
    dispose: () => void;
}

export function createVoicePlayer(audio: SkinAudio): VoicePlayer {
    const context = new AudioContext(isMobile ? { sampleRate: 24000 } : undefined);
    const gain = context.createGain();
    const buffers = new Map<number, Promise<AudioBuffer>>();

    let current: AudioBufferSourceNode | null = null;
    let token = 0;

    gain.connect(context.destination);

    function loadPart(index: number): Promise<AudioBuffer> {
        const cached = buffers.get(index);
        if (cached)
            return cached;

        const file = audio.parts[index];
        if (!file)
            return Promise.reject(new Error(`Voice part ${index} missing`));

        const buffer = fetchOk(DATA_ROOT + file)
            .then((response) => response.arrayBuffer())
            .then((data) => context.decodeAudioData(data));

        buffers.set(index, buffer);
        buffer.catch(() => buffers.delete(index));

        return buffer;
    }

    function stop() {
        token += 1;

        if (current)
        {
            const source = current;
            current = null;

            source.onended = null;
            source.stop();
        }
    }

    async function play(name: string | null, onEnd?: () => void) {
        stop();

        const cue = name ? audio.cues[name] : undefined;
        if (!cue)
            return;

        const id = token;
        if (context.state === "suspended")
            await context.resume();

        const buffer = await loadPart(cue.part);
        if (id !== token)
            return;

        const source = context.createBufferSource();
        source.buffer = buffer;

        source.connect(gain);
        source.onended = () => {
            if (current !== source)
                return;

            current = null;
            onEnd?.();
        };
        source.start(0, cue.start, cue.duration);

        current = source;
    }

    for (let index = 0; index < audio.parts.length; index++)
        void loadPart(index).catch(() => {});

    return {
        play,
        stop,
        setVolume: (volume: number) => {
            gain.gain.value = volume;
        },
        dispose: () => {
            stop();
            void context.close();
        }
    };
}
