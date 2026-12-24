import { router } from '@inertiajs/react';
import { poll as openPoll, presenter } from '@/routes/live';
import type { AudienceState, Slide } from '@/types';

/** The poll on a slide, which the audience can vote in while it is shown. */
export function pollOn(slide: Slide | undefined): string | null {
    if (slide?.kind !== 'canvas') {
        return null;
    }

    return (
        slide.content.elements.find(
            (element) => element.type === 'poll' && !element.hidden,
        )?.id ?? null
    );
}

/** Tell the server which poll the audience may vote in now. */
export function setOpenPoll(
    presentationId: number,
    audience: AudienceState,
    pollId: string | null,
) {
    if (audience.activePoll === pollId) {
        return;
    }

    router.put(
        openPoll.url(presentationId),
        { poll: pollId },
        { only: ['audience'], preserveScroll: true, preserveState: true },
    );
}

export function openPresenterView(presentationId: number) {
    window.open(
        presenter.url(presentationId),
        `presenter-${presentationId}`,
        'popup,width=1280,height=800',
    );
}
