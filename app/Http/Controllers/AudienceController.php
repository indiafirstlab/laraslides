<?php

namespace App\Http\Controllers;

use App\Events\AudienceChanged;
use App\Models\AudienceQuestion;
use App\Models\LiveSession;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * The page that people in the room open on their phones to vote and ask.
 */
class AudienceController extends Controller
{
    /**
     * The session key that tells one person in the audience from another.
     */
    public const string VOTER_KEY = 'audience_voter_id';

    public function show(Request $request, LiveSession $liveSession): Response
    {
        $voter = $this->voter($request);
        $presentation = $liveSession->presentation;
        $poll = $liveSession->active_poll === null ? null : ($presentation->polls()[$liveSession->active_poll] ?? null);

        return Inertia::render('live/audience', [
            'title' => $presentation->title,
            'token' => $liveSession->audience_token,
            'poll' => $poll === null ? null : [
                'id' => $liveSession->active_poll,
                ...$poll,
                'choice' => $liveSession->pollVotes()
                    ->where('element_id', $liveSession->active_poll)
                    ->where('voter', $voter)
                    ->value('option'),
                'results' => $liveSession->pollResults()[$liveSession->active_poll] ?? [],
            ],
            'questions' => $liveSession->questionList($voter),
        ]);
    }

    /**
     * Vote in the poll that is on the screen. Voting again changes the answer.
     */
    public function vote(Request $request, LiveSession $liveSession): RedirectResponse
    {
        $poll = $liveSession->active_poll === null ? null : ($liveSession->presentation->polls()[$liveSession->active_poll] ?? null);

        $validated = $request->validate([
            'poll' => ['required', 'string', Rule::in(array_filter([$poll === null ? null : $liveSession->active_poll]))],
            'option' => ['required', 'integer', 'min:0', 'max:'.max(0, count($poll['options'] ?? []) - 1)],
        ], [
            'poll.in' => 'This poll has closed.',
        ]);

        $liveSession->pollVotes()->updateOrCreate(
            ['element_id' => $validated['poll'], 'voter' => $this->voter($request)],
            ['option' => $validated['option']],
        );

        AudienceChanged::dispatch($liveSession);

        return back();
    }

    public function ask(Request $request, LiveSession $liveSession): RedirectResponse
    {
        $validated = $request->validate([
            'body' => ['required', 'string', 'max:280'],
        ], [
            'body.required' => 'Type your question first.',
            'body.max' => 'Keep your question under 280 characters.',
        ]);

        $liveSession->questions()->create([
            'voter' => $this->voter($request),
            'body' => Str::squish($validated['body']),
        ]);

        AudienceChanged::dispatch($liveSession);

        return back();
    }

    /**
     * Say that you want a question answered too, or take that back.
     */
    public function upvote(Request $request, LiveSession $liveSession, AudienceQuestion $question): RedirectResponse
    {
        abort_unless($question->live_session_id === $liveSession->id && ! $question->is_hidden, 404);

        $voter = $this->voter($request);
        $vote = $question->votes()->firstWhere('voter', $voter);

        if ($vote !== null) {
            $vote->delete();
        } else {
            $question->votes()->firstOrCreate(['voter' => $voter]);
        }

        AudienceChanged::dispatch($liveSession);

        return back();
    }

    private function voter(Request $request): string
    {
        return $request->session()->remember(self::VOTER_KEY, fn (): string => (string) Str::uuid());
    }
}
