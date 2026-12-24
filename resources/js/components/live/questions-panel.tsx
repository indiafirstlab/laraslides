import { router } from '@inertiajs/react';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { cn } from '@/lib/utils';
import { update as updateQuestion } from '@/routes/live/questions';
import type { AudienceQuestion } from '@/types';

type Props = {
    presentationId: number;
    questions: AudienceQuestion[];
    /** The question on the big screen now, if any. */
    shownQuestion: number | null;
    onShow: (question: AudienceQuestion | null) => void;
    className?: string;
};

function change(
    presentationId: number,
    question: AudienceQuestion,
    data: { is_answered?: boolean; is_hidden?: boolean },
) {
    router.patch(
        updateQuestion.url({
            presentation: presentationId,
            question: question.id,
        }),
        data,
        { only: ['audience'], preserveScroll: true, preserveState: true },
    );
}

/** The audience's questions, for the presenter to show, answer or hide. */
export function QuestionsPanel({
    presentationId,
    questions,
    shownQuestion,
    onShow,
    className,
}: Props) {
    const visible = questions.filter(({ isHidden }) => !isHidden);
    const hidden = questions.length - visible.length;

    return (
        <div className={cn('flex min-h-0 flex-col gap-3', className)}>
            {visible.length === 0 ? (
                <p className="text-pretty text-muted">
                    No questions yet. People in the room ask them from the
                    audience link.
                </p>
            ) : (
                <ol className="flex min-h-0 flex-col gap-2 overflow-y-auto">
                    {visible.map((question) => {
                        const isShown = shownQuestion === question.id;

                        return (
                            <li
                                key={question.id}
                                className={cn(
                                    'flex flex-col gap-2 rounded-lg p-3 ring-1 ring-ink/15',
                                    question.isAnswered && 'opacity-60',
                                    isShown && 'ring-2 ring-cobalt',
                                )}
                            >
                                <p className="text-pretty break-words">
                                    {question.body}
                                </p>
                                <div className="flex flex-wrap items-center gap-1.5 text-sm">
                                    <span className="mr-auto text-muted tabular-nums">
                                        {question.votes === 1
                                            ? '1 vote'
                                            : `${question.votes} votes`}
                                        {question.isAnswered && ' · Answered'}
                                    </span>
                                    <Button
                                        variant="quiet"
                                        aria-pressed={isShown}
                                        onClick={() =>
                                            onShow(isShown ? null : question)
                                        }
                                    >
                                        <Icon
                                            name={isShown ? 'eye-off' : 'eye'}
                                        />
                                        {isShown
                                            ? 'Take off screen'
                                            : 'Show on screen'}
                                    </Button>
                                    <Button
                                        variant="quiet"
                                        aria-pressed={question.isAnswered}
                                        onClick={() => {
                                            if (
                                                isShown &&
                                                !question.isAnswered
                                            ) {
                                                onShow(null);
                                            }

                                            change(presentationId, question, {
                                                is_answered:
                                                    !question.isAnswered,
                                            });
                                        }}
                                    >
                                        <Icon name="check" />
                                        {question.isAnswered
                                            ? 'Not answered'
                                            : 'Answered'}
                                    </Button>
                                    <Button
                                        variant="quiet"
                                        onClick={() => {
                                            if (isShown) {
                                                onShow(null);
                                            }

                                            change(presentationId, question, {
                                                is_hidden: true,
                                            });
                                        }}
                                    >
                                        <Icon name="trash" />
                                        Hide
                                    </Button>
                                </div>
                            </li>
                        );
                    })}
                </ol>
            )}
            {hidden > 0 && (
                <p className="text-sm text-muted">
                    {hidden === 1
                        ? '1 hidden question is not shown to the audience.'
                        : `${hidden} hidden questions are not shown to the audience.`}
                </p>
            )}
        </div>
    );
}

/** A question shown large over the slide, while the presenter answers it. */
export function QuestionBanner({ question }: { question: AudienceQuestion }) {
    return (
        <div
            role="status"
            className="pointer-events-none absolute inset-x-[6%] bottom-[6%] flex flex-col gap-[0.4em] rounded-[0.6em] bg-room/92 p-[1.2em] text-white shadow-2xl"
            style={{ fontSize: 'clamp(14px, 2.4vw, 42px)' }}
        >
            <span className="text-[0.55em] font-semibold tracking-wide text-lamp uppercase">
                Question from the audience
            </span>
            <span className="leading-snug text-balance">{question.body}</span>
        </div>
    );
}
