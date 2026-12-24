function getRange(first, last) {
    return Array.from({ length: last - first + 1 }, (_, index) => first + index);
}

// From the first used year up to the current year, or further if there is something upcoming
export function getTimelineYears(usedYears) {
    const currentYear = new Date().getFullYear();

    return getRange(Math.min(currentYear, ...usedYears), Math.max(currentYear, ...usedYears));
}

// Random picks can go back further than the timeline, or they would never be older than what's already there
const FIRST_PICKABLE_YEAR = 1965;

export function getPickableYears(usedYears) {
    return getRange(Math.min(FIRST_PICKABLE_YEAR, ...usedYears), new Date().getFullYear());
}
