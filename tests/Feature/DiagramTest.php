<?php

use App\Enums\SlideKind;
use App\Models\Diagram;
use App\Models\Presentation;
use App\Models\Slide;
use Inertia\Testing\AssertableInertia as Assert;

/**
 * @return array<string, mixed>
 */
function placedDiagram(Diagram $diagram, string $title = 'Old copy'): array
{
    return [
        'id' => 'placed',
        'type' => 'diagram',
        'x' => 80,
        'y' => 60,
        'width' => 640,
        'height' => 360,
        'diagram' => [...$diagram->snapshot(), 'title' => $title, 'elements' => []],
    ];
}

it('creates a diagram and opens it', function () {
    $presentation = Presentation::factory()->create();

    $response = $this->post(route('presentations.diagrams.store', $presentation));

    $diagram = $presentation->diagrams()->sole();
    $response->assertRedirect(route('presentations.diagrams.edit', [$presentation, $diagram]));
    expect($diagram->title)->toBe('Diagram 1')
        ->and($diagram->width)->toBe(1920)
        ->and($diagram->elements)->toBe([]);
});

it('shows the diagram editor', function () {
    $diagram = Diagram::factory()->create(['title' => 'Checkout flow']);

    $this->get(route('presentations.diagrams.edit', [$diagram->presentation, $diagram]))
        ->assertInertia(fn (Assert $page) => $page
            ->component('diagrams/edit')
            ->where('presentation.id', $diagram->presentation_id)
            ->where('diagram.title', 'Checkout flow')
            ->has('diagram.elements', 1));
});

it('gives the presentation editor its diagrams', function () {
    $diagram = Diagram::factory()->create();

    $this->get(route('presentations.edit', $diagram->presentation))
        ->assertInertia(fn (Assert $page) => $page
            ->has('diagrams', 1)
            ->where('diagrams.0.id', $diagram->id));
});

it('stores a diagram and updates the slides that show it', function () {
    $diagram = Diagram::factory()->create();
    $slide = Slide::factory()->for($diagram->presentation)->create([
        'kind' => SlideKind::Canvas,
        'content' => ['elements' => [placedDiagram($diagram)]],
    ]);
    $elements = [
        ['id' => 'web', 'type' => 'shape', 'x' => 0, 'y' => 0, 'width' => 200, 'height' => 100, 'text' => 'Web'],
        ['id' => 'db', 'type' => 'db-table', 'x' => 400, 'y' => 0, 'width' => 300, 'height' => 132, 'dbTable' => ['name' => 'users', 'columns' => []]],
    ];

    $this->put(route('presentations.diagrams.update', [$diagram->presentation, $diagram]), [
        'title' => 'Request flow',
        'width' => 2560,
        'height' => 1440,
        'elements' => $elements,
    ])->assertNoContent();

    expect($diagram->refresh())
        ->title->toBe('Request flow')
        ->width->toBe(2560)
        ->elements->toBe($elements);
    $copy = $slide->refresh()->content['elements'][0];
    expect($copy['diagram'])->toBe($diagram->snapshot())
        ->and($copy['x'])->toBe(80);
});

it('leaves copies of other diagrams alone', function () {
    $diagram = Diagram::factory()->create();
    $other = Diagram::factory()->for($diagram->presentation)->create();
    $slide = Slide::factory()->for($diagram->presentation)->create([
        'kind' => SlideKind::Canvas,
        'content' => ['elements' => [placedDiagram($other, 'Kept')]],
    ]);

    $this->put(route('presentations.diagrams.update', [$diagram->presentation, $diagram]), [
        'title' => 'Changed',
        'width' => 1920,
        'height' => 1080,
        'elements' => [],
    ])->assertNoContent();

    expect($slide->refresh()->content['elements'][0]['diagram']['title'])->toBe('Kept');
});

it('rejects a diagram that is too large', function () {
    $diagram = Diagram::factory()->create();

    $this->putJson(route('presentations.diagrams.update', [$diagram->presentation, $diagram]), [
        'title' => 'Too big',
        'width' => 20000,
        'height' => 1080,
        'elements' => [['type' => 'shape']],
    ])->assertJsonValidationErrors(['width', 'elements.0.id']);
});

it('only opens a diagram through its own presentation', function () {
    $diagram = Diagram::factory()->create();
    $other = Presentation::factory()->create();

    $this->get(route('presentations.diagrams.edit', [$other, $diagram]))->assertNotFound();
});

it('deletes a diagram but keeps the copies on slides', function () {
    $diagram = Diagram::factory()->create();
    $slide = Slide::factory()->for($diagram->presentation)->create([
        'kind' => SlideKind::Canvas,
        'content' => ['elements' => [placedDiagram($diagram, 'Copy')]],
    ]);

    $this->delete(route('presentations.diagrams.destroy', [$diagram->presentation, $diagram]))
        ->assertRedirect(route('presentations.edit', $diagram->presentation));

    expect(Diagram::query()->find($diagram->id))->toBeNull()
        ->and($slide->refresh()->content['elements'][0]['diagram']['title'])->toBe('Copy');
});

it('deletes diagrams with their presentation', function () {
    $diagram = Diagram::factory()->create();

    $diagram->presentation->delete();

    expect(Diagram::query()->count())->toBe(0);
});
