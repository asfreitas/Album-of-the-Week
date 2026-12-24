let handleUnauthorized = null;

// Sets the function to call when the backend says that nobody is logged in
export function onUnauthorized(handler) {
    handleUnauthorized = handler;
}

// Throws an error with the status if the backend refuses the request
async function request(url, options) {
    const response = await fetch(url, options);

    if (response.status === 401) {
        handleUnauthorized?.();
    }
    if (!response.ok) {
        throw Object.assign(new Error(`${url} answered with status ${response.status}`), { status: response.status });
    }
    return response.json();
}

export function getData(url) {
    return request(url);
}

export function postData(url, body) {
    return request(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
    });
}
