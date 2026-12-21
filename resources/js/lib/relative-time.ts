const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ['year', 31_536_000],
    ['month', 2_592_000],
    ['week', 604_800],
    ['day', 86_400],
    ['hour', 3_600],
    ['minute', 60],
];

const formatter = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

/** For example "2 hours ago" or "yesterday". */
export function relativeTime(date: string, now: number): string {
    const seconds = (now - new Date(date).getTime()) / 1000;

    for (const [unit, size] of units) {
        if (seconds >= size) {
            return formatter.format(-Math.floor(seconds / size), unit);
        }
    }

    return 'just now';
}
