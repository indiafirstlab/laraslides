<?php

use App\Http\Controllers\RemoteController;
use App\Models\LiveSession;
use App\Models\Presentation;
use App\Models\Slide;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;

const PHONE = ['REMOTE_ADDR' => '192.168.1.50'];

beforeEach(function () {
    $this->presentation = Slide::factory()->create()->presentation;
});

it('shows the big screen and keeps the same code after a reload', function () {
    $this->get(route('live.show', $this->presentation))
        ->assertInertia(fn (Assert $page) => $page->component('live/screen')->has('presentation.slides', 1));
    $token = LiveSession::sole()->token;

    $this->get(route('live.show', $this->presentation))
        ->assertInertia(fn (Assert $page) => $page->where('token', $token));
});

it('tells the big screen whether a phone has used the code', function () {
    $this->get(route('live.show', $this->presentation))
        ->assertInertia(fn (Assert $page) => $page->where('isCodeUsed', false));

    LiveSession::sole()->claimFor((string) Str::uuid());

    $this->get(route('live.show', $this->presentation))
        ->assertInertia(fn (Assert $page) => $page->where('isCodeUsed', true));
});

it('sends an empty presentation back to the editor', function () {
    $empty = Presentation::factory()->create();

    $this->get(route('live.show', $empty))->assertRedirect(route('presentations.edit', $empty));
});

it('connects the first phone and refuses a second one', function () {
    $session = LiveSession::factory()->for($this->presentation)->create();
    $url = route('remote.show', $session);

    $this->withServerVariables(PHONE)->get($url)
        ->assertInertia(fn (Assert $page) => $page->component('live/remote'));
    $this->withServerVariables(PHONE)->get($url)->assertOk();

    $this->withSession([RemoteController::DEVICE_KEY => (string) Str::uuid()])
        ->withServerVariables(PHONE)
        ->get($url)
        ->assertForbidden()
        ->assertSee('Another phone is the remote');
});

it('disconnects the old phone when a new code is made', function () {
    $session = LiveSession::factory()->for($this->presentation)->create(['device_id' => (string) Str::uuid()]);

    $this->put(route('live.update', $this->presentation))
        ->assertRedirect(route('live.show', $this->presentation));

    expect($session->fresh()->token)->not->toBe($session->token)
        ->and($session->fresh()->device_id)->toBeNull();
    $this->get(route('remote.show', $session))->assertNotFound()->assertSee('This code no longer works');
});

describe('live channel', function () {
    beforeEach(function () {
        config([
            'broadcasting.default' => 'reverb',
            'broadcasting.connections.reverb.key' => 'key',
            'broadcasting.connections.reverb.secret' => 'secret',
            'broadcasting.connections.reverb.app_id' => 'id',
        ]);
        require base_path('routes/channels.php');

        $this->deviceId = (string) Str::uuid();
        $this->session = LiveSession::factory()->for($this->presentation)->create(['device_id' => $this->deviceId]);
        $this->join = fn (string $token) => $this->postJson('/broadcasting/auth', [
            'socket_id' => '1234.5678',
            'channel_name' => "private-live.{$token}",
        ]);
    });

    it('lets the connected phone join', function () {
        $this->withSession([RemoteController::DEVICE_KEY => $this->deviceId])->withServerVariables(PHONE);

        ($this->join)($this->session->token)->assertOk()->assertJsonStructure(['auth']);
    });

    it('lets the computer join', function () {
        ($this->join)($this->session->token)->assertOk();
    });

    it('forbids a phone that knows the code but is not connected', function () {
        $this->withSession([RemoteController::DEVICE_KEY => (string) Str::uuid()])->withServerVariables(PHONE);

        ($this->join)($this->session->token)->assertForbidden();
    });

    it('forbids a phone without a session', function () {
        $this->withServerVariables(PHONE);

        ($this->join)($this->session->token)->assertForbidden();
    });

    it('forbids an unknown code', function () {
        ($this->join)('unknown')->assertForbidden();
    });
});
