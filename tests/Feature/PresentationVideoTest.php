<?php

use App\Models\Presentation;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

beforeEach(fn () => Storage::fake('public'));

it('stores a video with the presentation', function () {
    $presentation = Presentation::factory()->create();

    $name = $this->postJson(route('presentations.videos.store', $presentation), [
        'video' => UploadedFile::fake()->create('clip.mp4', 100, 'video/mp4'),
    ])->assertCreated()->json('name');

    Storage::disk('public')->assertExists("{$presentation->imageDirectory()}/{$name}");
    $this->get(route('presentations.videos.show', [$presentation, $name]))->assertOk();
});

it('rejects files that are not videos', function () {
    $presentation = Presentation::factory()->create();

    $this->postJson(route('presentations.videos.store', $presentation), [
        'video' => uploadWithRealContents('clip.mp4', '<?php echo "not a video";'),
    ])->assertJsonValidationErrorFor('video');

    expect(Storage::disk('public')->allFiles())->toBe([]);
});

it('sends a long video in limited parts', function (string $range, string $expected) {
    $presentation = Presentation::factory()->create();
    Storage::disk('public')->put("{$presentation->imageDirectory()}/clip.mp4", str_repeat('a', 3_000_000));

    $this->get(route('presentations.videos.show', [$presentation, 'clip.mp4']), ['Range' => $range])
        ->assertStatus(206)
        ->assertHeader('Content-Range', $expected);
})->with([
    'from the start' => ['bytes=0-', 'bytes 0-2097151/3000000'],
    'to the end' => ['bytes=2500000-', 'bytes 2500000-2999999/3000000'],
    'a small part' => ['bytes=10-19', 'bytes 10-19/3000000'],
]);

it('does not send a video that is missing', function () {
    $presentation = Presentation::factory()->create();

    $this->get(route('presentations.videos.show', [$presentation, 'missing.mp4']))->assertNotFound();
});
