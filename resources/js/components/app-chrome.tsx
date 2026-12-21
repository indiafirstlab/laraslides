import { Link } from '@inertiajs/react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { home } from '@/routes';

export const appName = import.meta.env.VITE_APP_NAME || 'Laraslides';

/** Where the public code lives. The links stay hidden until it is set. */
const sourceUrl = import.meta.env.VITE_SOURCE_URL;

function SourceLink({ className }: { className?: string }) {
    return sourceUrl ? (
        <a
            href={sourceUrl}
            target="_blank"
            rel="noreferrer"
            className={cn(
                'inline-flex min-h-9 items-center rounded-sm underline underline-offset-4 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 pointer-coarse:min-h-11',
                className,
            )}
        >
            Source code
        </a>
    ) : null;
}

/** The name with its mark: a 35 mm slide in its mount. */
export function Brand() {
    return (
        <span className="flex items-center gap-2.5 font-display text-xl font-bold">
            <svg aria-hidden="true" viewBox="0 0 24 24" className="size-7">
                <rect
                    x="1"
                    y="1"
                    width="22"
                    height="22"
                    rx="4"
                    className="fill-white"
                />
                <rect
                    x="5"
                    y="7"
                    width="14"
                    height="10"
                    rx="1"
                    className="fill-lamp"
                />
            </svg>
            {appName}
        </span>
    );
}

/** The bar at the top of the computer's pages. */
export function AppHeader({ children }: { children?: ReactNode }) {
    return (
        <header className="border-b border-white/15 bg-room px-5 py-3 text-white sm:px-10">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2">
                <Link
                    href={home()}
                    aria-label={`${appName}, all presentations`}
                    className="rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4"
                >
                    <Brand />
                </Link>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                    <SourceLink className="text-sm text-white/80" />
                    {children}
                </div>
            </div>
        </header>
    );
}

export function OpenSourceNote() {
    return (
        <>
            <p className="text-pretty">{appName} is open source.</p>
            <SourceLink />
        </>
    );
}

/** The bar at the bottom of the computer's pages. */
export function AppFooter() {
    return (
        <footer className="border-t border-white/15 bg-room px-5 py-5 text-sm text-white/80 sm:px-10">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2">
                <div className="flex flex-wrap items-center gap-x-4">
                    <OpenSourceNote />
                </div>
                <p>Your presentations are saved on your computer.</p>
            </div>
        </footer>
    );
}
