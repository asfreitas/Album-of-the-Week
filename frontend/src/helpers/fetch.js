const jsonHeaders = { 'Content-Type': 'application/json' };

// Returns undefined if the request fails or the response isn't JSON
export async function getData(url, headers) {
    try {
        const response = await fetch(url, { headers });
        return await response.json();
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

    // the backend answers 501 after adding an album (needs to be fixed there)
    if (response.status !== 501) {
        return response.json();
    }
}

export function postData(url, headers, body) {
    return sendData('POST', url, headers, body);
}

export function putData(url, headers, body) {
    return sendData('PUT', url, headers, body);
}
