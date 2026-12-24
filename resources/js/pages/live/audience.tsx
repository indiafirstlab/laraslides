import { Head, router, useForm } from '@inertiajs/react';
import type { FormEvent } from 'react';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { useAudienceChannel } from '@/hooks/use-audience-channel';
import { cn } from '@/lib/utils';
import { show } from '@/routes/audience';
import { store as storeQuestion } from '@/routes/audience/questions';
import { store as storeQuestionVote } from '@/routes/audience/questions/votes';
import { store as storeVote } from '@/routes/audience/votes';
import type { AudienceQuestion } from '@/types';

type Props = {
    title: string;
    token: string;
    poll: {
        id: string;
        question: string;
        options: string[];
        /** The option this person chose, if they voted. */
        choice: number | null;
        results: number[];
    } | null;
    questions: AudienceQuestion[];
};

const MAX_QUESTION = 280;
const visit = {
    only: ['poll', 'questions'],
    preserveScroll: true,
    preserveState: true,
};

/** The page that people in the room open on their phones. */
export default function Audience({ title, token, poll, questions }: Props) {
    const form = useForm({ body: '' });
    const voteForm = useForm<{ poll: string; option: number }>({
        poll: '',
        option: 0,
    });

    useAudienceChannel(token, ['poll', 'questions']);

    const total = poll?.results.reduce((sum, count) => sum + count, 0) ?? 0;

    function vote(option: number) {
        if (!poll) {
            return;
        }

        voteForm.transform(() => ({ poll: poll.id, option }));
        voteForm.post(storeVote.url(token), visit);
    }

    function ask(event: FormEvent) {
        event.preventDefault();
        form.post(storeQuestion.url(token), {
            ...visit,
            onSuccess: () => form.reset(),
        });
    }

    return (
        <main className="min-h-dvh bg-table px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))] text-ink">
            <Head title={title} />
            <div className="mx-auto flex max-w-lg flex-col gap-5">
                <header className="flex flex-col gap-0.5 pt-2">
                    <p className="text-sm text-muted">You are watching</p>
                    <h1 className="font-display text-2xl leading-tight font-bold text-balance">
                        {title}
                    </h1>
                </header>

                <section
                    aria-labelledby="poll-title"
                    className="flex flex-col gap-3 rounded-xl bg-mount p-5 shadow-sm"
                >
                    {poll ? (
                        <>
                            <h2
                                id="poll-title"
                                className="text-lg leading-snug font-bold text-pretty"
                            >
                                {poll.question || 'Vote'}
                            </h2>
                            <ul className="flex flex-col gap-2">
                                {poll.options.map((option, index) => {
                                    const isChosen = poll.choice === index;
                                    const share =
                                        poll.choice !== null && total > 0
                                            ? (poll.results[index] ?? 0) / total
                                            : null;

                                    return (
                                        <li key={index}>
                                            <button
                                                type="button"
                                                aria-pressed={isChosen}
                                                disabled={voteForm.processing}
                                                className={cn(
                                                    'relative flex min-h-13 w-full items-center gap-3 overflow-hidden rounded-lg px-4 text-left font-medium ring-1 ring-ink/20 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-cobalt',
                                                    isChosen &&
                                                        'ring-2 ring-cobalt',
                                                )}
                                                onClick={() => vote(index)}
                                            >
                                                {share !== null && (
                                                    <span
                                                        aria-hidden="true"
                                                        className="absolute inset-y-0 left-0 bg-cobalt/12 transition-[width] duration-500 motion-reduce:transition-none"
                                                        style={{
                                                            width: `${share * 100}%`,
                                                        }}
                                                    />
                                                )}
                                                <span className="relative flex-1">
                                                    {option}
                                                </span>
                                                {isChosen && (
                                                    <span className="relative text-cobalt">
                                                        <Icon name="check" />
                                                        <span className="sr-only">
                                                            Your vote
                                                        </span>
                                                    </span>
                                                )}
                                                {share !== null && (
                                                    <span className="relative tabular-nums">
                                                        {Math.round(
                                                            share * 100,
                                                        )}
                                                        %
                                                    </span>
                                                )}
                                            </button>
                                        </li>
                                    );
                                })}
                            </ul>
                            <p role="status" className="text-sm text-muted">
                                {voteForm.errors.poll ??
                                    voteForm.errors.option ??
                                    (poll.choice === null
                                        ? 'Tap an answer to vote. You can change it while the poll is open.'
                                        : `${total} ${total === 1 ? 'vote' : 'votes'} so far. Tap another answer to change yours.`)}
                            </p>
                        </>
                    ) : (
                        <>
                            <h2 id="poll-title" className="font-bold">
                                No poll right now
                            </h2>
                            <p className="text-pretty text-muted">
                                When a slide with a poll is on the screen, you
                                can vote here. This page updates by itself.
                            </p>
                        </>
                    )}
                </section>

                <section
                    aria-labelledby="questions-title"
                    className="flex flex-col gap-3"
                >
                    <h2 id="questions-title" className="text-lg font-bold">
                        Ask a question
                    </h2>
                    <form onSubmit={ask} className="flex flex-col gap-2">
                        <label htmlFor="question" className="sr-only">
                            Your question
                        </label>
                        <textarea
                            id="question"
                            rows={3}
                            maxLength={MAX_QUESTION}
                            className="field resize-none"
                            placeholder="What would you like to know?"
                            value={form.data.body}
                            aria-invalid={form.errors.body ? true : undefined}
                            aria-describedby="question-help"
                            onChange={(event) =>
                                form.setData('body', event.target.value)
                            }
                        />
                        <div className="flex items-center justify-between gap-3">
                            <p
                                id="question-help"
                                className={cn(
                                    'text-sm',
                                    form.errors.body
                                        ? 'text-danger'
                                        : 'text-muted',
                                )}
                            >
                                {form.errors.body ??
                                    `${MAX_QUESTION - form.data.body.length} characters left. The presenter sees your question; your name is not sent.`}
                            </p>
                            <Button
                                type="submit"
                                className="min-h-11 shrink-0"
                                disabled={
                                    form.processing ||
                                    form.data.body.trim() === ''
                                }
                            >
                                Send
                            </Button>
                        </div>
                    </form>

                    {questions.length > 0 && (
                        <>
                            <h3 className="pt-2 font-bold">
                                Questions from the room
                            </h3>
                            <p className="-mt-2 text-sm text-muted">
                                Vote for the ones you want answered too.
                            </p>
                            <ol className="flex flex-col gap-2">
                                {questions.map((question) => (
                                    <li
                                        key={question.id}
                                        className={cn(
                                            'flex items-start gap-3 rounded-lg bg-mount p-3 shadow-sm',
                                            question.isAnswered && 'opacity-60',
                                        )}
                                    >
                                        <button
                                            type="button"
                                            aria-pressed={question.hasVoted}
                                            aria-label={
                                                question.hasVoted
                                                    ? `Take back your vote. ${question.votes} votes.`
                                                    : `Vote for this question. ${question.votes} votes.`
                                            }
                                            className={cn(
                                                'flex min-h-12 min-w-12 shrink-0 flex-col items-center justify-center rounded-md text-sm font-semibold tabular-nums ring-1 focus-visible:outline-3 focus-visible:outline-cobalt',
                                                question.hasVoted
                                                    ? 'bg-cobalt text-white ring-cobalt'
                                                    : 'ring-ink/20',
                                            )}
                                            onClick={() =>
                                                router.post(
                                                    storeQuestionVote.url({
                                                        liveSession: token,
                                                        question: question.id,
                                                    }),
                                                    {},
                                                    visit,
                                                )
                                            }
                                        >
                                            <Icon name="up" />
                                            {question.votes}
                                        </button>
                                        <div className="flex min-w-0 flex-col gap-1 pt-1">
                                            <p className="text-pretty break-words">
                                                {question.body}
                                            </p>
                                            {(question.isMine ||
                                                question.isAnswered) && (
                                                <p className="text-xs text-muted">
                                                    {[
                                                        question.isMine &&
                                                            'Your question',
                                                        question.isAnswered &&
                                                            'Answered',
                                                    ]
                                                        .filter(Boolean)
                                                        .join(' · ')}
                                                </p>
                                            )}
                                        </div>
                                    </li>
                                ))}
                            </ol>
                        </>
                    )}
                </section>

                <p className="text-center text-xs text-muted">
                    <a
                        href={show.url(token)}
                        className="underline underline-offset-2"
                    >
                        Reload this page
                    </a>{' '}
                    if it stops updating.
                </p>
            </div>
        </main>
    );
}
