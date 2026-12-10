import { DATA_ROOT, fetchJson, fetchOk } from "@/data/fetchData";
import { isMobile } from "@/device";
import { BaseTexture, Rectangle, Texture } from "pixi.js";
import { AtlasAttachmentLoader, SkeletonBinary, SkeletonJson, type SkeletonData } from "@pixi-spine/runtime-3.8";
import { TextureAtlas } from "@pixi-spine/base";

export interface SpinePage {
    name: string;
    file: string;
    atlasSize: [number, number];
    textureSize: [number, number];
    stretched: boolean;
    mobileFile?: string;
}

export interface SkeletonIndex {
    name: string;
    skeleton: string;
    skeletonFormat: "binary" | "json";
    atlas: string;
    scale: number;
    defaultMix: number;
    mixes: Array<{ from: string; to: string; duration: number }>;
    straightAlpha: boolean;
    pages: SpinePage[];
}

export interface LoadedSkeleton {
    index: SkeletonIndex;
    skeletonData: SkeletonData;
}

interface LoadedPage {
    info: SpinePage;
    base: BaseTexture;
}

export interface SkeletonLoader {
    load: (indexPath: string) => Promise<LoadedSkeleton>;
    dispose: () => void;
}

const PLACEHOLDER_MARGIN = 16;

function placeRegions(atlas: TextureAtlas, pages: Map<string, LoadedPage>) {
    for (const region of atlas.regions)
    {
        const page = pages.get(region.page.name);
        if (!page)
            continue;

        const kx = page.info.textureSize[0] / page.info.atlasSize[0];
        const ky = page.info.textureSize[1] / page.info.atlasSize[1];
        const { frame, orig, trim, rotate } = region.texture;
        const x = frame.x * kx;
        const y = frame.y * ky;
        const width = frame.width * kx;
        const height = frame.height * ky;
        const overflowX = Math.max(0, x + width - page.base.width);
        const overflowY = Math.max(0, y + height - page.base.height);
        const placedTrim = trim ? trim.clone() : new Rectangle(0, 0, orig.width, orig.height);

        if (rotate === 0)
        {
            placedTrim.width -= overflowX / kx;
            placedTrim.height -= overflowY / ky;
        }
        else
        {
            placedTrim.width -= overflowY / ky;
            placedTrim.height -= overflowX / kx;
        }

        region.texture = new Texture(
            page.base,
            new Rectangle(x, y, width - overflowX, height - overflowY),
            orig.clone(),
            placedTrim,
            rotate
        );
        region.page.baseTexture = page.base;
    }
}

export function createSkeletonLoader(): SkeletonLoader {
    const controller = new AbortController();
    const textures = new Map<string, Promise<BaseTexture>>();

    function loadTexture(url: string): Promise<BaseTexture> {
        const cached = textures.get(url);
        if (cached)
            return cached;

        const texture = fetchOk(url, controller.signal)
            .then((response) => response.blob())
            .then((blob) => createImageBitmap(blob))
            .then((bitmap) => new BaseTexture(bitmap, { resourceOptions: { ownsImageBitmap: true } }));

        textures.set(url, texture);

        return texture;
    }

    async function loadPage(dir: string, info: SpinePage): Promise<[string, LoadedPage]> {
        const base = await loadTexture(dir + (isMobile && info.mobileFile ? info.mobileFile : info.file));

        return [info.file, { info: { ...info, textureSize: [base.realWidth, base.realHeight] }, base }];
    }

    async function load(indexPath: string): Promise<LoadedSkeleton> {
        const index = await fetchJson<SkeletonIndex>(indexPath, controller.signal);
        const dir = DATA_ROOT + indexPath.slice(0, indexPath.lastIndexOf("/") + 1);

        const [atlasText, skeletonSource, pageEntries] = await Promise.all([
            fetchOk(dir + index.atlas, controller.signal).then((r) => r.text()),
            index.skeletonFormat === "json"
                ? fetchOk(dir + index.skeleton, controller.signal).then((r) => r.json())
                : fetchOk(dir + index.skeleton, controller.signal).then((r) => r.arrayBuffer()),
            Promise.all(index.pages.map((info) => loadPage(dir, info)))
        ]);

        const pages = new Map(pageEntries);
        const atlas = await new Promise<TextureAtlas>((resolve) => {
            new TextureAtlas(atlasText, (pageName, done) => {
                const page = pages.get(pageName);
                if (!page)
                    throw new Error(`Atlas page ${pageName} not in ${indexPath}`);

                const [width, height] = page.info.atlasSize;
                done(new BaseTexture(null, { width: width + PLACEHOLDER_MARGIN, height: height + PLACEHOLDER_MARGIN }));
            }, (loaded) => resolve(loaded));
        });

        placeRegions(atlas, pages);

        const attachmentLoader = new AtlasAttachmentLoader(atlas);
        let skeletonData: SkeletonData;

        if (skeletonSource instanceof ArrayBuffer)
            skeletonData = new SkeletonBinary(attachmentLoader).readSkeletonData(new Uint8Array(skeletonSource));
        else
            skeletonData = new SkeletonJson(attachmentLoader).readSkeletonData(skeletonSource);

        return { index, skeletonData };
    }

    function dispose() {
        controller.abort();

        for (const texture of textures.values())
            texture.then((base) => base.destroy()).catch(() => {});
    }

    return { load, dispose };
}
