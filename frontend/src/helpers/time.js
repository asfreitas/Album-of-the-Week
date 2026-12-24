// 215000 -> 3:35
export function formatLength(milliseconds) {
    const seconds = Math.round(milliseconds / 1000);

    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

// 139 -> 2 h 19 min
export function formatRuntime(minutes) {
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;

    return [hours > 0 && `${hours} h`, rest > 0 && `${rest} min`].filter(Boolean).join(' ');
}
