import { DATA_ROOT, fetchJson, fetchOk } from "@/data/fetchData";
import { Assets, BaseTexture, Rectangle, Texture } from "pixi.js";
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

const PLACEHOLDER_MARGIN = 16;

async function loadPage(dir: string, info: SpinePage): Promise<[string, LoadedPage]> {
    const texture = await Assets.load<Texture>(dir + info.file);

    return [info.file, { info, base: texture.baseTexture }];
}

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
