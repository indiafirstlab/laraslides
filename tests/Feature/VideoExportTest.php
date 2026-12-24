<?php

use App\Models\Presentation;
use Illuminate\Http\UploadedFile;
use Illuminate\Process\PendingProcess;
use Illuminate\Support\Facades\Process;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(fn () => config(['services.converters.ffmpeg' => '/usr/bin/ffmpeg']));

it('tells the editor that MP4 videos can be made', function () {
    $presentation = Presentation::factory()->create();

    $this->get(route('presentations.edit', $presentation))
        ->assertInertia(fn (Assert $page) => $page->where('canMakeMp4', true));
});

it('turns a recorded video into an MP4 file', function () {
    $uuid = Str::uuid();
    Str::createUuidsUsing(fn () => $uuid);
    $mp4Path = storage_path("app/private/video-exports/$uuid.mp4");
    Process::fake(function (PendingProcess $process) use ($mp4Path) {
        file_put_contents($mp4Path, 'mp4');

        return Process::result();
    });
    $presentation = Presentation::factory()->create(['title' => 'Quarterly review']);

    $response = $this->post(route('presentations.video-export.store', $presentation), [
        'video' => UploadedFile::fake()->create('slides.webm', 100, 'video/webm'),
    ]);

    $response->assertOk()->assertDownload('quarterly-review.mp4');
    Process::assertRan(fn (PendingProcess $process) => $process->command[0] === '/usr/bin/ffmpeg'
        && in_array('libx264', $process->command, true));
    Str::createUuidsNormally();
});

it('explains when the video cannot be converted', function () {
    Process::fake(fn () => Process::result(exitCode: 1));
    $presentation = Presentation::factory()->create();

    $this->postJson(route('presentations.video-export.store', $presentation), [
        'video' => UploadedFile::fake()->create('slides.webm', 100, 'video/webm'),
    ])->assertJsonValidationErrorFor('video');
});

it('only converts WebM videos', function () {
    Process::fake();
    $presentation = Presentation::factory()->create();

    $this->postJson(route('presentations.video-export.store', $presentation), [
        'video' => uploadWithRealContents('slides.webm', '<?php echo "no";'),
    ])->assertJsonValidationErrorFor('video');

    Process::assertNothingRan();
});
