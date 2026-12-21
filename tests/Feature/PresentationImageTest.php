<?php

use App\Models\Presentation;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

beforeEach(fn () => Storage::fake('public'));

it('stores an image and returns its path and size', function () {
    $presentation = Presentation::factory()->create();

    $response = $this->postJson(route('presentations.images.store', $presentation), [
        'image' => UploadedFile::fake()->image('photo.png', 300, 200),
    ])->assertCreated()->assertJson(['width' => 300, 'height' => 200]);

    expect($response->json('path'))->toStartWith($presentation->imageDirectory());
    Storage::disk('public')->assertExists($response->json('path'));
});

it('rejects files that are not safe images', function (string $name, string $contents) {
    $presentation = Presentation::factory()->create();

    $this->postJson(route('presentations.images.store', $presentation), [
        'image' => uploadWithRealContents($name, $contents),
    ])->assertJsonValidationErrorFor('image');

    expect(Storage::disk('public')->allFiles())->toBe([]);
})->with([
    'svg with a script' => ['image.svg', '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'],
    'php named as a picture' => ['image.png', '<?php echo 1;'],
]);
