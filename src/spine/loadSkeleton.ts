import { DATA_ROOT, fetchJson, fetchOk } from "@/data/fetchData";
import { Assets, Rectangle, Texture, type BaseTexture } from "pixi.js";
import { AtlasAttachmentLoader, SkeletonBinary, SkeletonJson, type SkeletonData } from "@pixi-spine/runtime-3.8";
import { TextureAtlas } from "@pixi-spine/base";

export interface SpinePage {
    name: string;
    file: string;
    atlasSize: [number, number];
    textureSize: [number, number];
    stretched: boolean;
}

export interface SkeletonIndex {
    name: string;
    skeleton: string;
    skeletonFormat: "binary" | "json";
    atlas: string;
    defaultMix: number;
    mixes: Array<{ from: string; to: string; duration: number }>;
    straightAlpha: boolean;
    scale: number;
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

async function loadPage(dir: string, info: SpinePage): Promise<[string, LoadedPage]> {
    const texture = await Assets.load<Texture>(dir + info.file);

    return [info.file, { info, base: texture.baseTexture }];
}

/** Unity stretches atlas pages to its import size; map atlas-pixel frames onto the real texture. */
function rescaleRegions(atlas: TextureAtlas, pages: Map<string, LoadedPage>) {
    for (const region of atlas.regions)
    {
        const page = pages.get(region.page.name);
        if (!page?.info.stretched)
            continue;

        const kx = page.info.textureSize[0] / page.info.atlasSize[0];
        const ky = page.info.textureSize[1] / page.info.atlasSize[1];
        const { frame, orig, trim, rotate } = region.texture;
        const x = frame.x * kx;
        const y = frame.y * ky;
        const scaled = new Rectangle(
            x,
            y,
            Math.min(frame.width * kx, page.base.width - x),
            Math.min(frame.height * ky, page.base.height - y)
        );

        region.texture = new Texture(page.base, scaled, orig.clone(), trim?.clone(), rotate);
    }
}

export async function loadSkeleton(indexPath: string): Promise<LoadedSkeleton> {
    const index = await fetchJson<SkeletonIndex>(indexPath);
    const dir = DATA_ROOT + indexPath.slice(0, indexPath.lastIndexOf("/") + 1);
    const [atlasText, skeletonSource, pageEntries] = await Promise.all([
        fetchOk(dir + index.atlas).then((r) => r.text()),
        index.skeletonFormat === "json"
            ? fetchOk(dir + index.skeleton).then((r) => r.json())
            : fetchOk(dir + index.skeleton).then((r) => r.arrayBuffer()),
        Promise.all(index.pages.map((info) => loadPage(dir, info)))
    ]);

    const pages = new Map(pageEntries);
    const atlas = await new Promise<TextureAtlas>((resolve) => {
        new TextureAtlas(atlasText, (pageName, done) => {
            const page = pages.get(pageName);
            if (!page)
                throw new Error(`Atlas page ${pageName} not in ${indexPath}`);

            done(page.base);
        }, (loaded) => resolve(loaded));
    });

    rescaleRegions(atlas, pages);

    const attachmentLoader = new AtlasAttachmentLoader(atlas);
    let skeletonData: SkeletonData;

    if (skeletonSource instanceof ArrayBuffer)
        skeletonData = new SkeletonBinary(attachmentLoader).readSkeletonData(new Uint8Array(skeletonSource));
    else
        skeletonData = new SkeletonJson(attachmentLoader).readSkeletonData(skeletonSource);

    return { index, skeletonData };
}
