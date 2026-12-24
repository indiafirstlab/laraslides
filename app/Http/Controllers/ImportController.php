<?php

namespace App\Http\Controllers;

use App\Enums\PresentationStatus;
use App\Http\Requests\StoreImportRequest;
use App\Jobs\ImportPresentation;
use App\Models\Presentation;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class ImportController extends Controller
{
    public function store(StoreImportRequest $request): RedirectResponse
    {
        $file = $request->file('file');
        $extension = Str::lower($file->getClientOriginalExtension());
        $path = $file->storeAs('imports', Str::uuid().'.'.$extension, 'local');

        if ($path === false) {
            throw ValidationException::withMessages(['file' => 'The file could not be saved. Check that this computer has free disk space.']);
        }

        $presentation = Presentation::create([
            'title' => Str::limit(pathinfo($file->getClientOriginalName(), PATHINFO_FILENAME), 190),
            'status' => PresentationStatus::Importing,
        ]);

        ImportPresentation::dispatch($presentation, $path, $extension === 'pptx' && $request->boolean('editable'));

        return to_route('home');
    }
}
