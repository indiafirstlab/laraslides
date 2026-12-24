<?php

use App\Enums\SlideKind;
use App\Models\Presentation;
use Database\Seeders\ExamplePresentationsSeeder;

it('makes the example presentations', function () {
    $this->seed(ExamplePresentationsSeeder::class);

    expect(Presentation::query()->orderBy('id')->pluck('title')->all())->toBe([
        'Example · Feature tour',
        'Example · Architecture',
        'Example · Database schema',
        'Example · Developer guide',
    ]);
    Presentation::query()->each(fn (Presentation $presentation) => expect($presentation->slides()->count())->toBeGreaterThanOrEqual(4));
});

it('replaces the examples when it runs again, and leaves other decks alone', function () {
    $own = Presentation::factory()->create(['title' => 'My talk']);

    $this->seed(ExamplePresentationsSeeder::class);
    $this->seed(ExamplePresentationsSeeder::class);

    expect(Presentation::query()->count())->toBe(5)
        ->and($own->fresh())->not->toBeNull();
});

it('joins connectors only to items on the same slide', function () {
    $this->seed(ExamplePresentationsSeeder::class);

    $slides = Presentation::query()->with('slides')->get()->flatMap->slides
        ->filter(fn ($slide) => $slide->kind === SlideKind::Canvas);

    foreach ($slides as $slide) {
        $elements = collect($slide->content['elements']);
        $ids = $elements->pluck('id');

        expect($ids->duplicates())->toBeEmpty();

        foreach ($elements->where('type', 'connector') as $connector) {
            foreach (['from', 'to'] as $end) {
                $target = $elements->firstWhere('id', $connector['connector'][$end]['id']);
                expect($target)->not->toBeNull();

                if (isset($connector['connector'][$end]['column'])) {
                    expect(collect($target['dbTable']['columns'])->pluck('id'))
                        ->toContain($connector['connector'][$end]['column']);
                }
            }
        }
    }
});

it('places the big schema diagram on a slide', function () {
    $this->seed(ExamplePresentationsSeeder::class);

    $presentation = Presentation::query()->where('title', 'Example · Database schema')->sole();
    $diagram = $presentation->diagrams()->sole();
    $placed = collect($presentation->slides->last()->content['elements'])->firstWhere('type', 'diagram');

    expect($placed['diagram'])->toBe($diagram->snapshot())
        ->and(collect($diagram->elements)->where('type', 'db-table'))->toHaveCount(7);
});

it('opens every example in the editor', function () {
    $this->seed(ExamplePresentationsSeeder::class);

    Presentation::query()->each(fn (Presentation $presentation) => $this->get(route('presentations.edit', $presentation))->assertOk());
});
