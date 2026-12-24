import { useEffect, useState } from 'react';
import { getData } from '../helpers/fetch';

// Loads JSON from the backend. Both data and error are undefined while loading.
// Loads nothing without a path. Call reload to try again after an error.
export function useApi(path) {
    const [result, setResult] = useState({});
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        let ignore = false;

        if (path) {
            getData(path)
                .then(data => ({ data }), error => ({ error }))
                .then(loaded => {
                    // skip responses that arrive after the path changed or the component unmounted
                    if (!ignore) {
                        setResult({ ...loaded, path, attempt });
                    }
                });
        }

        return () => {
            ignore = true;
        };
    }, [path, attempt]);

    const isCurrent = result.path === path && result.attempt === attempt;

    return {
        data: isCurrent ? result.data : undefined,
        error: isCurrent ? result.error : undefined,
        reload: () => setAttempt(attempt + 1)
    };
}
