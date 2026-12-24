export const FIRST_YEAR = 1965;

// Every year from the first one up to and including the current year
export function getYears() {
    const count = new Date().getFullYear() - FIRST_YEAR + 1;
    return Array.from({ length: count }, (_, index) => FIRST_YEAR + index);
}
