export const DATA_ROOT = `${import.meta.env.BASE_URL}data/`;

export async function fetchOk(url: string): Promise<Response> {
    const response = await fetch(url);
    if (!response.ok)
        throw new Error(`${response.status} ${url}`);

    return response;
}

export async function fetchJson<T>(path: string): Promise<T> {
    return (await fetchOk(DATA_ROOT + path)).json() as Promise<T>;
}
