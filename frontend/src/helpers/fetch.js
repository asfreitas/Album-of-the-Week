const jsonHeaders = { 'Content-Type': 'application/json' };

async function readJson(response) {
    if (!response.ok) {
        throw new Error(`${response.url} answered with status ${response.status}`);
    }
    return response.json();
}

// Returns undefined if the request fails
export async function getData(url, headers) {
    try {
        return await readJson(await fetch(url, { headers }));
    }
    catch (error) {
        console.error(error);
    }
}

async function sendData(method, url, headers, body) {
    const response = await fetch(url, {
        method,
        headers: { ...headers, ...jsonHeaders },
        body: JSON.stringify(body)
    });
    return readJson(response);
}

export function postData(url, headers, body) {
    return sendData('POST', url, headers, body);
}

export function putData(url, headers, body) {
    return sendData('PUT', url, headers, body);
}
