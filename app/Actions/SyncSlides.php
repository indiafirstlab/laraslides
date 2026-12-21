<?php

namespace App\Actions;

use App\Models\Presentation;
use App\Models\Slide;
use Illuminate\Support\Facades\DB;
use Throwable;

class SyncSlides
{
    /**
     * Make the presentation contain exactly the given slides, in the given order.
     *
     * @param  list<array{id: string, kind: string, content: array<string, mixed>, notes?: string|null}>  $slides
     *
     * @throws Throwable
     */
    public function handle(Presentation $presentation, array $slides): void
    {
        DB::transaction(function () use ($presentation, $slides): void {
            $existing = $presentation->slides()->get()->keyBy('id');

            $presentation->slides()->whereNotIn('id', array_column($slides, 'id'))->delete();

            foreach ($slides as $position => $attributes) {
                $slide = $existing->get($attributes['id']) ?? new Slide(['id' => $attributes['id']]);

                $slide->fill([
                    'position' => $position,
                    'kind' => $attributes['kind'],
                    'content' => $attributes['content'],
                    'notes' => $attributes['notes'] ?? null,
                ]);

                $presentation->slides()->save($slide);
            }
        });
    }
}
