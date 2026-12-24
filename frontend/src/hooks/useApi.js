import { useEffect, useState } from 'react';
import { API_URL } from '../config';
import { getData } from '../helpers/fetch';

// Loads JSON from the backend. Returns undefined until it has loaded, or if the request failed.
export function useApi(path) {
    const [data, setData] = useState();

    useEffect(() => {
        let ignore = false;

        getData(API_URL + path).then(result => {
            // skip responses that arrive after the path changed or the component unmounted
            if (!ignore) {
                setData(result);
            }
        });

        return () => {
            ignore = true;
        };
    }, [path]);

    return data;
}
