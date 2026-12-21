<?php

namespace App\Jobs;

use App\Actions\ConvertDocumentToImages;
use App\Actions\ReadSpeakerNotes;
use App\Enums\PresentationStatus;
use App\Enums\SlideKind;
use App\Exceptions\DocumentConversionException;
use App\Models\Presentation;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Http\File as HttpFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Storage;
use Throwable;

class ImportPresentation implements ShouldQueue
{
    use Queueable;

    public int $tries = 1;

    public int $timeout = 400;

    public bool $deleteWhenMissingModels = true;

    /**
     * Create a new job instance.
     */
    public function __construct(public Presentation $presentation, public string $documentPath)
    {
        //
    }

    /**
     * Execute the job.
     *
     * @throws DocumentConversionException|Throwable
     */
    public function handle(ConvertDocumentToImages $convert, ReadSpeakerNotes $readNotes): void
    {
        $document = Storage::disk('local')->path($this->documentPath);
        $workingDirectory = $this->workingDirectory();

        $images = $convert->handle($document, $workingDirectory);
        $notes = str_ends_with($document, '.pptx') ? $readNotes->handle($document) : [];
        $hasMatchingNotes = count($notes) === count($images);

        $slides = [];

        foreach ($images as $position => $image) {
            [$width, $height] = getimagesize($image) ?: [1920, 1080];

            $slides[] = [
                'position' => $position,
                'kind' => SlideKind::Image,
                'content' => [
                    'path' => Storage::disk('public')->putFile($this->presentation->imageDirectory(), new HttpFile($image)),
                    'width' => $width,
                    'height' => $height,
                    'fit' => $height > $width ? 'width' : 'contain',
                ],
                'notes' => $hasMatchingNotes ? $notes[$position] : null,
            ];
        }

        DB::transaction(function () use ($slides): void {
            $this->presentation->slides()->createMany($slides);
            $this->presentation->update(['status' => PresentationStatus::Ready]);
        });

        $this->cleanUp();
    }

    /**
     * Handle a job failure.
     */
    public function failed(?Throwable $exception): void
    {
        $this->presentation->update([
            'status' => PresentationStatus::Failed,
            'import_error' => $exception instanceof DocumentConversionException
                ? $exception->getMessage()
                : 'Something went wrong while reading this file. Try exporting it as a PDF and uploading that.',
        ]);

        $this->cleanUp();
    }

    private function cleanUp(): void
    {
        File::deleteDirectory($this->workingDirectory());
        Storage::disk('local')->delete($this->documentPath);
    }

    private function workingDirectory(): string
    {
        return storage_path("app/private/imports/work-{$this->presentation->id}");
    }
}
