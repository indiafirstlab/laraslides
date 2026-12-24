<?php

use App\Models\Presentation;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

beforeEach(fn () => Storage::fake('public'));

it('stores a sound with the presentation and plays it back', function () {
    $presentation = Presentation::factory()->create();

    $name = $this->postJson(route('presentations.audio.store', $presentation), [
        'audio' => UploadedFile::fake()->create('song.m4a', 100, 'audio/mp4'),
    ])->assertCreated()->json('name');

    expect($name)->toEndWith('.m4a');
    Storage::disk('public')->assertExists("{$presentation->imageDirectory()}/{$name}");
    $this->get(route('presentations.audio.show', [$presentation, $name]))->assertOk();
});

it('rejects files that are not sounds', function () {
    $presentation = Presentation::factory()->create();

    $this->postJson(route('presentations.audio.store', $presentation), [
        'audio' => uploadWithRealContents('song.mp3', '<?php echo "not a sound";'),
    ])->assertJsonValidationErrorFor('audio');

    expect(Storage::disk('public')->allFiles())->toBe([]);
});

it('does not play a sound that is missing', function () {
    $presentation = Presentation::factory()->create();

    $this->get(route('presentations.audio.show', [$presentation, 'missing.mp3']))->assertNotFound();
});
