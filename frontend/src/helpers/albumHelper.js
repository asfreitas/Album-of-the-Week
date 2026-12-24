import { postData } from './fetch';
import { isTokenExpired } from './searchHelper';

export function insertAlbum(url, token, album) {
    const headers = isTokenExpired(token) ? {} : { access_token: token[0] };

    return postData(url, headers, album);
}
