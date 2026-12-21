/** What the big screen tells the phone. */
export type ScreenState = {
    index: number;
    /** How many animated items are visible, out of how many. */
    step: number;
    steps: number;
    started: boolean;
    elapsed: number;
    scrollTop: number;
    maxScroll: number;
};

/** What the phone asks the big screen to do. */
export type RemoteCommand =
    | { type: 'start' }
    | { type: 'next' }
    | { type: 'previous' }
    | { type: 'go'; index: number }
    | { type: 'scroll'; by: number }
    | { type: 'reset-timer' }
    | { type: 'play-video' }
    | { type: 'end' };

/** A position on the slide from 0 to 1, or null when the finger is lifted. */
export type LaserPoint = { x: number; y: number } | { x: null; y: null };

export type LiveMessages = {
    hello: Record<string, never>;
    state: ScreenState;
    command: RemoteCommand;
    laser: LaserPoint;
};
