<?php

namespace App\Http\Controllers;

use App\Actions\UpdateDiagramCopies;
use App\Http\Requests\UpdateDiagramRequest;
use App\Models\Diagram;
use App\Models\Presentation;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response as InertiaResponse;
use Throwable;

class DiagramController extends Controller
{
    public function store(Presentation $presentation): RedirectResponse
    {
        $diagram = $presentation->diagrams()->create([
            'title' => 'Diagram '.($presentation->diagrams()->count() + 1),
            'width' => 1920,
            'height' => 1080,
            'elements' => [],
        ]);

        return to_route('presentations.diagrams.edit', [$presentation, $diagram]);
    }

    public function edit(Presentation $presentation, Diagram $diagram): InertiaResponse
    {
        return Inertia::render('diagrams/edit', [
            'presentation' => $presentation->only(['id', 'title', 'theme']),
            'diagram' => $diagram,
        ]);
    }

    /**
     * @throws Throwable
     */
    public function update(UpdateDiagramRequest $request, Presentation $presentation, Diagram $diagram, UpdateDiagramCopies $updateDiagramCopies): Response
    {
        DB::transaction(function () use ($request, $diagram, $updateDiagramCopies): void {
            // Validating the ids and types keeps only those keys of each item.
            $diagram->update([
                ...$request->safe()->only(['title', 'width', 'height']),
                'elements' => $request->array('elements'),
            ]);
            $updateDiagramCopies->handle($diagram);
        });

        return response()->noContent();
    }

    public function destroy(Presentation $presentation, Diagram $diagram): RedirectResponse
    {
        $diagram->delete();

        return to_route('presentations.edit', $presentation);
    }
}
