// 215000 -> 3:35
export function formatLength(milliseconds) {
    const seconds = Math.round(milliseconds / 1000);

    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
