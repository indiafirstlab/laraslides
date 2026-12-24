<?php

use App\Enums\AspectRatio;
use App\Enums\Theme;
use App\Models\Presentation;
use App\Models\Slide;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;

/**
 * @param  array<string, mixed>  $overrides
 * @return array<string, mixed>
 */
function slidePayload(array $overrides = []): array
{
    return [
        'id' => (string) Str::uuid(),
        'kind' => 'markdown',
        'content' => ['markdown' => '# Hello'],
        'notes' => '',
        ...$overrides,
    ];
}

it('lists presentations with their first slide and slide count', function () {
    $presentation = Presentation::factory()->create(['title' => 'Quarterly review']);
    Slide::factory()->for($presentation)->create(['position' => 1]);
    $first = Slide::factory()->for($presentation)->create(['position' => 0]);

    $this->get(route('home'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('presentations/index')
            ->has('presentations', 1)
            ->where('presentations.0.title', 'Quarterly review')
            ->where('presentations.0.slides_count', 2)
            ->where('presentations.0.first_slide.id', $first->id));
});

it('creates a presentation with one title slide and opens the editor', function () {
    $response = $this->post(route('presentations.store'));

    $presentation = Presentation::sole();
    $response->assertRedirect(route('presentations.edit', $presentation));
    expect($presentation->slides)->toHaveCount(1)
        ->and($presentation->slides->first()->content['layout'])->toBe('title');
});

it('starts a presentation in the chosen theme', function () {
    $this->post(route('presentations.store'), ['theme' => 'poster'])->assertRedirect();

    expect(Presentation::sole()->theme)->toBe(Theme::Poster);
});

it('starts a wide presentation unless another slide shape is chosen', function () {
    $this->post(route('presentations.store'))->assertRedirect();
    $this->post(route('presentations.store'), ['aspect' => '9:16'])->assertRedirect();

    expect(Presentation::query()->oldest('id')->pluck('aspect')->all())
        ->toBe([AspectRatio::Wide, AspectRatio::Portrait]);
});

it('does not create a presentation in an unknown slide shape', function () {
    $this->post(route('presentations.store'), ['aspect' => '2:1'])->assertSessionHasErrors('aspect');

    expect(Presentation::count())->toBe(0);
});

it('saves every slide shape', function (AspectRatio $aspect) {
    $presentation = Presentation::factory()->create();

    $this->putJson(route('presentations.update', $presentation), [
        'title' => 'Title',
        'theme' => 'daylight',
        'aspect' => $aspect->value,
        'slides' => [],
    ])->assertNoContent();

    expect($presentation->fresh()->aspect)->toBe($aspect);
})->with(AspectRatio::cases());

it('does not create a presentation in an unknown theme', function () {
    $this->post(route('presentations.store'), ['theme' => 'neon'])->assertSessionHasErrors('theme');

    expect(Presentation::count())->toBe(0);
});

it('starts a presentation from a template', function () {
    $slides = [slidePayload(['notes' => 'Say hello']), slidePayload(['content' => ['markdown' => 'Second']])];

    $this->post(route('presentations.store'), ['title' => 'Business pitch', 'theme' => 'signal', 'slides' => $slides])
        ->assertRedirect();

    $presentation = Presentation::sole();
    expect($presentation->title)->toBe('Business pitch')
        ->and($presentation->slides->modelKeys())->toBe(array_column($slides, 'id'))
        ->and($presentation->slides[0]->notes)->toBe('Say hello')
        ->and($presentation->slides[1]->content)->toBe(['markdown' => 'Second']);
});

it('does not start a presentation with a slide that already exists', function () {
    $slide = Slide::factory()->create();

    $this->post(route('presentations.store'), ['slides' => [slidePayload(['id' => $slide->id])]])
        ->assertSessionHasErrors('slides.0.id');

    expect(Presentation::count())->toBe(1);
});

it('shows every slide in order on the print page', function () {
    $presentation = Presentation::factory()->create();
    $second = Slide::factory()->for($presentation)->create(['position' => 1]);
    $first = Slide::factory()->for($presentation)->create(['position' => 0]);

    $this->get(route('presentations.print', $presentation))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('presentations/print')
            ->has('presentation.slides', 2)
            ->where('presentation.slides.0.id', $first->id)
            ->where('presentation.slides.1.id', $second->id));
});

it('adds, changes, reorders and removes slides in one save', function () {
    $presentation = Presentation::factory()->create();
    $kept = Slide::factory()->for($presentation)->create(['position' => 0]);
    $removed = Slide::factory()->for($presentation)->create(['position' => 1]);
    $added = slidePayload(['notes' => 'Say hello']);

    $this->putJson(route('presentations.update', $presentation), [
        'title' => 'New title',
        'theme' => 'night',
        'slides' => [
            $added,
            slidePayload(['id' => $kept->id, 'content' => ['markdown' => 'Changed']]),
        ],
    ])->assertNoContent();

    $presentation->refresh();
    expect($presentation->title)->toBe('New title')
        ->and($presentation->theme->value)->toBe('night')
        ->and($presentation->slides->modelKeys())->toBe([$added['id'], $kept->id])
        ->and($presentation->slides[0]->notes)->toBe('Say hello')
        ->and($presentation->slides[1]->content)->toBe(['markdown' => 'Changed']);
    $this->assertModelMissing($removed);
});

it('keeps spaces and empty text in slides exactly as typed', function () {
    $presentation = Presentation::factory()->create();
    $content = ['layout' => 'bullets', 'heading' => '', 'body' => "  indented\n"];

    $this->putJson(route('presentations.update', $presentation), [
        'title' => 'Title',
        'theme' => 'sage',
        'slides' => [slidePayload(['kind' => 'layout', 'content' => $content])],
    ])->assertNoContent();

    expect($presentation->slides()->sole()->content)->toBe($content);
});

it('rejects a slide that belongs to another presentation', function () {
    $presentation = Presentation::factory()->create();
    $foreign = Slide::factory()->create();

    $this->putJson(route('presentations.update', $presentation), [
        'title' => 'Title',
        'theme' => 'daylight',
        'slides' => [slidePayload(['id' => $foreign->id])],
    ])->assertJsonValidationErrorFor('slides.0.id');

    expect($foreign->fresh()->content)->toBe($foreign->content);
});

it('rejects invalid deck details', function (array $changes, string $field) {
    $presentation = Presentation::factory()->create();

    $this->putJson(route('presentations.update', $presentation), [
        'title' => 'Title',
        'theme' => 'daylight',
        'slides' => [],
        ...$changes,
    ])->assertJsonValidationErrorFor($field);
})->with([
    'no title' => [['title' => ''], 'title'],
    'unknown theme' => [['theme' => 'neon'], 'theme'],
    'unknown slide shape' => [['aspect' => '21:9'], 'aspect'],
    'unknown slide kind' => [fn () => ['slides' => [slidePayload(['kind' => 'video'])]], 'slides.0.kind'],
]);

it('saves every built-in theme', function (Theme $theme) {
    $presentation = Presentation::factory()->create();

    $this->putJson(route('presentations.update', $presentation), [
        'title' => 'Title',
        'theme' => $theme->value,
        'slides' => [],
    ])->assertNoContent();

    expect($presentation->fresh()->theme)->toBe($theme);
})->with(Theme::cases());

it('deletes a presentation with its slides and images', function () {
    Storage::fake('public');
    $slide = Slide::factory()->create();
    $path = "{$slide->presentation->imageDirectory()}/photo.jpg";
    Storage::disk('public')->put($path, 'image');

    $this->delete(route('presentations.destroy', $slide->presentation))
        ->assertRedirect(route('home'));

    $this->assertModelMissing($slide);
    Storage::disk('public')->assertMissing($path);
});
