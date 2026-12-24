<?php

use App\Enums\SlideKind;
use App\Events\AudienceChanged;
use App\Models\AudienceQuestion;
use App\Models\LiveSession;
use App\Models\PollVote;
use App\Models\Slide;
use Illuminate\Support\Facades\Event;
use Inertia\Testing\AssertableInertia as Assert;

const AUDIENCE_PHONE = ['REMOTE_ADDR' => '192.168.1.60'];

beforeEach(function () {
    Event::fake([AudienceChanged::class]);
    $slide = Slide::factory()->create([
        'kind' => SlideKind::Canvas,
        'content' => ['elements' => [[
            'id' => 'poll-1', 'type' => 'poll', 'x' => 0, 'y' => 0, 'width' => 600, 'height' => 400,
            'poll' => ['question' => 'Lunch?', 'options' => ['Pizza', 'Salad', 'Soup']],
        ]]],
    ]);
    $this->presentation = $slide->presentation;
    $this->session = LiveSession::factory()->for($this->presentation)->create(['audience_token' => 'join-code']);
});

it('gives the big screen and the presenter window an audience link', function () {
    $this->session->update(['audience_token' => null]);

    $this->get(route('live.show', $this->presentation))
        ->assertInertia(fn (Assert $page) => $page
            ->where('audienceToken', $this->session->fresh()->audience_token)
            ->has('audienceUrls')
            ->where('audience.activePoll', null));

    $this->get(route('live.presenter', $this->presentation))
        ->assertInertia(fn (Assert $page) => $page->component('live/presenter')->has('presentation.slides', 1));
});

it('opens the poll on the screen for the audience', function () {
    $this->put(route('live.poll', $this->presentation), ['poll' => 'poll-1'])->assertRedirect();

    expect($this->session->fresh()->active_poll)->toBe('poll-1');
    Event::assertDispatched(AudienceChanged::class);

    $this->withServerVariables(AUDIENCE_PHONE)
        ->get(route('audience.show', 'join-code'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('live/audience')
            ->where('poll.question', 'Lunch?')
            ->where('poll.options', ['Pizza', 'Salad', 'Soup'])
            ->where('poll.choice', null));
});

it('refuses to open a poll that is not in the presentation', function () {
    $this->put(route('live.poll', $this->presentation), ['poll' => 'elsewhere'])->assertSessionHasErrors('poll');

    expect($this->session->fresh()->active_poll)->toBeNull();
});

it('counts one vote for each person, who can change it', function () {
    $this->session->update(['active_poll' => 'poll-1']);
    PollVote::factory()->for($this->session)->create(['element_id' => 'poll-1', 'option' => 2]);

    $phone = $this->withServerVariables(AUDIENCE_PHONE);
    $phone->post(route('audience.votes.store', 'join-code'), ['poll' => 'poll-1', 'option' => 0])->assertRedirect();
    $phone->post(route('audience.votes.store', 'join-code'), ['poll' => 'poll-1', 'option' => 1])->assertRedirect();

    expect($this->session->pollResults())->toBe(['poll-1' => [0, 1, 1]]);
    $phone->get(route('audience.show', 'join-code'))
        ->assertInertia(fn (Assert $page) => $page->where('poll.choice', 1)->where('poll.results', [0, 1, 1]));
    Event::assertDispatchedTimes(AudienceChanged::class, 2);
});

it('refuses votes for a closed poll or an option that does not exist', function (?string $activePoll, array $vote, string $field) {
    $this->session->update(['active_poll' => $activePoll]);

    $this->withServerVariables(AUDIENCE_PHONE)
        ->post(route('audience.votes.store', 'join-code'), $vote)
        ->assertSessionHasErrors($field);

    expect(PollVote::count())->toBe(0);
})->with([
    'poll closed' => [null, ['poll' => 'poll-1', 'option' => 0], 'poll'],
    'missing option' => ['poll-1', ['poll' => 'poll-1', 'option' => 3], 'option'],
]);

it('lets the presenter start a poll over', function () {
    PollVote::factory()->for($this->session)->count(2)->create(['element_id' => 'poll-1']);

    $this->delete(route('live.poll.clear', [$this->presentation, 'poll-1']))->assertRedirect();

    expect(PollVote::count())->toBe(0);
});

it('takes questions from the audience, with the most wanted first', function () {
    $popular = AudienceQuestion::factory()->for($this->session)->create(['body' => 'When is the break?']);
    $popular->votes()->create(['voter' => fake()->uuid()]);
    AudienceQuestion::factory()->for($this->session)->hidden()->create(['body' => 'Rude']);

    $phone = $this->withServerVariables(AUDIENCE_PHONE);
    $phone->post(route('audience.questions.store', 'join-code'), ['body' => "  What   about\ncosts? "])->assertRedirect();

    $phone->get(route('audience.show', 'join-code'))
        ->assertInertia(fn (Assert $page) => $page
            ->has('questions', 2)
            ->where('questions.0.body', 'When is the break?')
            ->where('questions.0.votes', 1)
            ->where('questions.1.body', 'What about costs?')
            ->where('questions.1.isMine', true));
});

it('refuses empty or very long questions', function (string $body) {
    $this->withServerVariables(AUDIENCE_PHONE)
        ->post(route('audience.questions.store', 'join-code'), ['body' => $body])
        ->assertSessionHasErrors('body');

    expect(AudienceQuestion::count())->toBe(0);
})->with([
    'empty' => [''],
    'too long' => [str_repeat('a', 281)],
]);

it('lets each person vote for a question once, and take it back', function () {
    $question = AudienceQuestion::factory()->for($this->session)->create();
    $phone = $this->withServerVariables(AUDIENCE_PHONE);

    $phone->post(route('audience.questions.votes.store', ['join-code', $question]));
    expect($question->votes()->count())->toBe(1);

    $phone->post(route('audience.questions.votes.store', ['join-code', $question]));
    expect($question->votes()->count())->toBe(0);
});

it('lets the presenter mark questions answered or hide them', function () {
    $question = AudienceQuestion::factory()->for($this->session)->create();

    $this->patch(route('live.questions.update', [$this->presentation, $question]), ['is_answered' => true, 'is_hidden' => true])
        ->assertRedirect();

    expect($question->fresh())->is_answered->toBeTrue()->is_hidden->toBeTrue();
});

it('keeps questions to their own presentation', function () {
    $other = AudienceQuestion::factory()->create();

    $this->patch(route('live.questions.update', [$this->presentation, $other]), ['is_hidden' => true])->assertNotFound();
    $this->withServerVariables(AUDIENCE_PHONE)
        ->post(route('audience.questions.votes.store', ['join-code', $other]))
        ->assertNotFound();
});

it('lets only this computer moderate', function () {
    $question = AudienceQuestion::factory()->for($this->session)->create();

    $this->withServerVariables(AUDIENCE_PHONE)
        ->patch(route('live.questions.update', [$this->presentation, $question]), ['is_hidden' => true])
        ->assertForbidden();
    $this->withServerVariables(AUDIENCE_PHONE)
        ->put(route('live.poll', $this->presentation), ['poll' => 'poll-1'])
        ->assertForbidden();
});

it('sends changes on a channel for this audience', function () {
    $channels = (new AudienceChanged($this->session))->broadcastOn();

    expect($channels[0]->name)->toBe('audience.join-code');
});

it('shows nothing for an unknown audience link', function () {
    $this->withServerVariables(AUDIENCE_PHONE)->get(route('audience.show', 'wrong'))->assertNotFound();
});
