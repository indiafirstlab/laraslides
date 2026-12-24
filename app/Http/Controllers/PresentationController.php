<?php

namespace App\Http\Controllers;

use App\Actions\ConvertVideoToMp4;
use App\Actions\SyncSlides;
use App\Enums\AspectRatio;
use App\Enums\SlideKind;
use App\Enums\Theme;
use App\Http\Requests\StorePresentationRequest;
use App\Http\Requests\UpdatePresentationRequest;
use App\Models\Presentation;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response as InertiaResponse;
use Throwable;

class PresentationController extends Controller
{
    public function index(): InertiaResponse
    {
        return Inertia::render('presentations/index', [
            'presentations' => Presentation::query()
                ->with('firstSlide')
                ->withCount('slides')
                ->latest('updated_at')
                ->latest('id')
                ->get()
                ->map(fn (Presentation $presentation): array => [
                    ...$presentation->only(['id', 'title', 'theme', 'aspect', 'status', 'import_error', 'slides_count', 'updated_at']),
                    'first_slide' => $presentation->firstSlide,
                ]),
        ]);
    }

    /**
     * @throws Throwable
     */
    public function store(StorePresentationRequest $request, SyncSlides $syncSlides): RedirectResponse
    {
        $presentation = DB::transaction(function () use ($request, $syncSlides): Presentation {
            $presentation = Presentation::create([
                'title' => $request->validated('title', 'Untitled presentation'),
                'theme' => $request->enum('theme', Theme::class) ?? Theme::Daylight,
                'aspect' => $request->enum('aspect', AspectRatio::class) ?? AspectRatio::Wide,
            ]);

            $syncSlides->handle($presentation, $request->validated('slides', [[
                'id' => (string) Str::uuid(),
                'kind' => SlideKind::Layout->value,
                'content' => ['layout' => 'title', 'heading' => '', 'body' => ''],
            ]]));

            return $presentation;
        });

        return to_route('presentations.edit', $presentation);
    }

    /**
     * Show every slide on its own page, ready to be saved as a PDF.
     */
    public function print(Presentation $presentation): InertiaResponse
    {
        return Inertia::render('presentations/print', [
            'presentation' => [
                ...$presentation->only(['id', 'title', 'theme', 'aspect']),
                'slides' => $presentation->slides,
            ],
        ]);
    }

    public function edit(Presentation $presentation, ConvertVideoToMp4 $convertVideoToMp4): InertiaResponse
    {
        return Inertia::render('presentations/edit', [
            'presentation' => [
                ...$presentation->only(['id', 'title', 'theme', 'aspect']),
                'slides' => $presentation->slides,
            ],
            'diagrams' => $presentation->diagrams,
            'canMakeMp4' => $convertVideoToMp4->binary() !== null,
        ]);
    }

    /**
     * @throws Throwable
     */
    public function update(UpdatePresentationRequest $request, Presentation $presentation, SyncSlides $syncSlides): Response
    {
        DB::transaction(function () use ($request, $presentation, $syncSlides): void {
            $presentation->update($request->safe()->only(['title', 'theme', 'aspect']));
            $syncSlides->handle($presentation, $request->validated('slides'));
            $presentation->touch();
        });

        return response()->noContent();
    }

    public function destroy(Presentation $presentation): RedirectResponse
    {
        $presentation->delete();

        Storage::disk('public')->deleteDirectory($presentation->imageDirectory());

        return to_route('home');
    }
}
