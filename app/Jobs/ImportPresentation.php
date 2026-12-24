<?php

namespace App\Jobs;

use App\Actions\ConvertDocumentToImages;
use App\Actions\ReadPowerPointSlides;
use App\Actions\ReadSpeakerNotes;
use App\Enums\AspectRatio;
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
    public function __construct(public Presentation $presentation, public string $documentPath, public bool $editable = false)
    {
        //
    }

    /**
     * Execute the job.
     *
     * @throws DocumentConversionException|Throwable
     */
    public function handle(ConvertDocumentToImages $convert, ReadSpeakerNotes $readNotes, ReadPowerPointSlides $readSlides): void
    {
        $document = Storage::disk('local')->path($this->documentPath);
        $workingDirectory = $this->workingDirectory();

        if ($this->editable) {
            $this->importEditable($readSlides->handle($document, $this->presentation), $readNotes->handle($document));

            return;
        }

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
     * Save slides with text, shapes and pictures that can be changed.
     *
     * @param  array{aspect: AspectRatio, slides: list<array<string, mixed>>}  $read
     * @param  list<string>  $notes
     */
    private function importEditable(array $read, array $notes): void
    {
        $hasMatchingNotes = count($notes) === count($read['slides']);
        $slides = [];

        foreach ($read['slides'] as $position => $content) {
            $slides[] = [
                'position' => $position,
                'kind' => SlideKind::Canvas,
                'content' => $content,
                'notes' => $hasMatchingNotes ? $notes[$position] : null,
            ];
        }

        DB::transaction(function () use ($slides, $read): void {
            $this->presentation->slides()->createMany($slides);
            $this->presentation->update(['status' => PresentationStatus::Ready, 'aspect' => $read['aspect']]);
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
