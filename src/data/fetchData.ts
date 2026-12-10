export const DATA_ROOT = `${import.meta.env.BASE_URL}data/`;

export async function fetchOk(url: string, signal?: AbortSignal): Promise<Response> {
    const response = await fetch(url, { signal });
    if (!response.ok)
        throw new Error(`${response.status} ${url}`);

    return response;
}

export async function fetchJson<T>(path: string, signal?: AbortSignal): Promise<T> {
    return (await fetchOk(DATA_ROOT + path, signal)).json() as Promise<T>;
}
