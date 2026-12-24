const paths = {
    undo: 'M8 5L4 9l4 4M4 9h10a5 5 0 0 1 0 10h-4',
    redo: 'M16 5l4 4-4 4M20 9H10a5 5 0 0 0 0 10h4',
    text: 'M5 6V4h14v2M12 4v16M9 20h6',
    shapes: 'M4 4h9v9H4zM21 15a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0Z',
    picture: 'M3 5h18v14H3zM3 16l5-5 5 5 3-3 5 5M16.5 9.5h.01',
    star: 'M12 3l2.7 5.8 6.3.8-4.6 4.3 1.2 6.3-5.6-3.1-5.6 3.1 1.2-6.3L3 9.6l6.3-.8z',
    table: 'M3 5h18v14H3zM3 10h18M3 14.5h18M9 5v14M15 5v14',
    chart: 'M4 20h16M7 16v-5M12 16V5M17 16V8',
    video: 'M3 6h12v12H3zM15 10.5l6-3.5v10l-6-3.5',
    'align-left': 'M4 6h16M4 12h10M4 18h13',
    'align-center': 'M4 6h16M7 12h10M5.5 18h13',
    'align-right': 'M4 6h16M10 12h10M7 18h13',
    bullets: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
    download: 'M12 4v12M7 11l5 5 5-5M4 20h16',
    move: 'M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3',
    check: 'M5 12.5l4.5 4.5L19 7.5',
    phone: 'M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM11 18h2',
    expand: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
    menu: 'M4 7h16M4 12h16M4 17h16',
    plus: 'M12 5v14M5 12h14',
    play: 'M7 5l12 7-12 7z',
    upload: 'M12 16V4M7 9l5-5 5 5M4 16v4h16v-4',
    trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
    copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
    search: 'M20 20l-4.5-4.5M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z',
    clock: 'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
    grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
    left: 'M15 5l-7 7 7 7',
    right: 'M9 5l7 7-7 7',
    up: 'M5 15l7-7 7 7',
    down: 'M5 9l7 7 7-7',
    swipe: 'M8 8l-4 4 4 4M16 8l4 4-4 4M4 12h16',
    laser: 'M12 3v4M12 17v4M3 12h4M17 12h4M14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
    lock: 'M5 11h14v10H5zM8 11V8a4 4 0 0 1 8 0v3',
    unlock: 'M5 11h14v10H5zM8 11V8a4 4 0 0 1 7.5-2',
    eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
    'eye-off':
        'M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3 3.9M6.5 6.6C3.7 8.4 2 12 2 12s3.5 7 10 7a9.6 9.6 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2',
    layers: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5M3 17.5l9 5 9-5',
    brush: 'M18.5 3.5l2 2-8 8-2-2zM10.5 11.5l2 2c0 3-2 5-5 5-1.5 0-3-.5-4-1.5 1.5 0 2-1 2-2.5 0-2 2-3 5-3z',
    group: 'M3 3h7v7H3zM14 14h7v7h-7zM10 6.5h4v4M6.5 10v4h4',
    music: 'M9 18V5l12-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
    crop: 'M6 2v14a2 2 0 0 0 2 2h14M2 6h14a2 2 0 0 1 2 2v14',
    gauge: 'M12 14l4-4M3.5 17a9 9 0 1 1 17 0',
    poll: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
    present: 'M3 4h18v12H3zM8 21l4-5 4 5',
    timer: 'M10 2h4M12 14l3-3M20 13a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z',
    question:
        'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM9.5 9.5a2.5 2.5 0 1 1 3.7 2.2c-.9.5-1.2 1-1.2 2M12 16.8v.1',
    image: 'M3 5h18v14H3zM3 16l5-5 5 5 3-3 5 5M16.5 9.5h.01',
    film: 'M3 4h18v16H3zM7 4v16M17 4v16M3 8h4M3 12h4M3 16h4M17 8h4M17 12h4M17 16h4',
    diagram: 'M3 3h7v5H3zM14 16h7v5h-7zM6.5 8v5.5h11V16',
    connector: 'M5 19a2 2 0 1 1 0-4 2 2 0 0 1 0 4ZM6.5 15.5l11-11M13 4.5h4.5V9',
};

export type IconName = keyof typeof paths;

export function Icon({ name }: { name: IconName }) {
    return (
        <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="size-5 shrink-0 fill-none stroke-current stroke-2"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <path d={paths[name]} />
        </svg>
    );
}
