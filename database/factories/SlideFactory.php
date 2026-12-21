<?php

namespace Database\Factories;

use App\Enums\SlideKind;
use App\Models\Presentation;
use App\Models\Slide;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Slide>
 */
class SlideFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'presentation_id' => Presentation::factory(),
            'position' => 0,
            'kind' => SlideKind::Markdown,
            'content' => ['markdown' => '# '.fake()->sentence(3)],
            'notes' => null,
        ];
    }
}
