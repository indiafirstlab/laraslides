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

/** A question that someone in the audience asked. */
export type AudienceQuestion = {
    id: number;
    body: string;
    votes: number;
    isAnswered: boolean;
    isHidden: boolean;
    /** Whether the person looking voted for it, or asked it. */
    hasVoted: boolean;
    isMine: boolean;
};

/** What the audience sent, as the presenter sees it. */
export type AudienceState = {
    activePoll: string | null;
    /** Votes for each option, by the id of the poll's item. */
    results: Record<string, number[]>;
    questions: AudienceQuestion[];
};

/** What the presenter's window asks the big screen to do. */
export type PresenterCommand =
    | RemoteCommand
    | { type: 'show-question'; question: AudienceQuestion | null };

/** Messages between the big screen and the presenter's window. */
export type PresenterMessages = {
    hello: Record<string, never>;
    state: ScreenState & {
        startedAt: number | null;
        shownQuestion: number | null;
    };
    command: PresenterCommand;
};
