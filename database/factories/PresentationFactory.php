<?php

namespace Database\Factories;

use App\Enums\AspectRatio;
use App\Enums\PresentationStatus;
use App\Enums\Theme;
use App\Models\Presentation;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Presentation>
 */
class PresentationFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'title' => fake()->sentence(3),
            'theme' => Theme::Daylight,
            'aspect' => AspectRatio::Wide,
            'status' => PresentationStatus::Ready,
        ];
    }
}
