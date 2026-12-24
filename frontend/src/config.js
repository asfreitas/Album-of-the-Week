// Falls back to the same origin when REACT_APP_API_URL isn't set
export const API_URL = import.meta.env.REACT_APP_API_URL ?? '';
