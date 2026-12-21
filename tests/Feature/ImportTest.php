<?php

use App\Actions\ConvertDocumentToImages;
use App\Actions\ReadSpeakerNotes;
use App\Enums\PresentationStatus;
use App\Exceptions\DocumentConversionException;
use App\Jobs\ImportPresentation;
use App\Models\Presentation;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Process;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;

/**
 * Write a small .pptx whose slides are stored out of order, with one hidden.
 */
function writePptxWithNotes(string $path): void
{
    $relationships = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
    $package = 'http://schemas.openxmlformats.org/package/2006/relationships';
    $archive = new ZipArchive;
    $archive->open($path, ZipArchive::CREATE | ZipArchive::OVERWRITE);
    $archive->addFromString('ppt/presentation.xml', "<p:presentation xmlns:p=\"p\" xmlns:r=\"{$relationships}\"><p:sldIdLst><p:sldId id=\"1\" r:id=\"rId2\"/><p:sldId id=\"2\" r:id=\"rId3\"/><p:sldId id=\"3\" r:id=\"rId1\"/></p:sldIdLst></p:presentation>");
    $archive->addFromString('ppt/_rels/presentation.xml.rels', "<Relationships xmlns=\"{$package}\"><Relationship Id=\"rId1\" Type=\"{$relationships}/slide\" Target=\"slides/slide1.xml\"/><Relationship Id=\"rId2\" Type=\"{$relationships}/slide\" Target=\"slides/slide2.xml\"/><Relationship Id=\"rId3\" Type=\"{$relationships}/slide\" Target=\"slides/slide3.xml\"/></Relationships>");
    $archive->addFromString('ppt/slides/slide1.xml', '<p:sld xmlns:p="p"/>');
    $archive->addFromString('ppt/slides/slide2.xml', '<p:sld xmlns:p="p"/>');
    $archive->addFromString('ppt/slides/slide3.xml', '<p:sld xmlns:p="p" show="0"/>');
    $archive->addFromString('ppt/slides/_rels/slide2.xml.rels', "<Relationships xmlns=\"{$package}\"><Relationship Id=\"rId1\" Type=\"{$relationships}/notesSlide\" Target=\"../notesSlides/notesSlide1.xml\"/></Relationships>");
    $archive->addFromString('ppt/notesSlides/notesSlide1.xml', '<p:notes xmlns:p="p" xmlns:a="a"><p:sp><p:ph type="sldNum"/><a:p><a:t>7</a:t></a:p></p:sp><p:sp><p:ph type="body"/><a:p><a:t>Welcome </a:t><a:t>everyone</a:t></a:p><a:p><a:t>Second line</a:t></a:p></p:sp></p:notes>');
    $archive->close();
}

beforeEach(function () {
    Storage::fake('local');
    Storage::fake('public');
});

it('queues an uploaded document for import', function () {
    Queue::fake();

    $this->post(route('imports.store'), [
        'file' => UploadedFile::fake()->createWithContent('Sales plan.pdf', "%PDF-1.4\n%%EOF"),
    ])->assertRedirect(route('home'));

    $presentation = Presentation::sole();
    expect($presentation->title)->toBe('Sales plan')
        ->and($presentation->status)->toBe(PresentationStatus::Importing);
    Queue::assertPushed(ImportPresentation::class, fn (ImportPresentation $job): bool => $job->presentation->is($presentation)
        && Storage::disk('local')->exists($job->documentPath));
});

it('rejects files that are not a PDF or PowerPoint', function (string $name, string $contents, string $message) {
    Queue::fake();

    $this->post(route('imports.store'), [
        'file' => uploadWithRealContents($name, $contents),
    ])->assertSessionHasErrors(['file' => $message]);

    Queue::assertNothingPushed();
})->with([
    'wrong extension' => ['notes.txt', 'text', 'Choose a .pdf or .pptx file.'],
    'renamed text file' => ['notes.pdf', 'text', 'This file is not a real PDF or PowerPoint file.'],
]);

it('creates one slide per page with its speaker notes', function () {
    Storage::disk('local')->put('imports/deck.pptx', '');
    $document = Storage::disk('local')->path('imports/deck.pptx');
    writePptxWithNotes($document);
    $page = UploadedFile::fake()->image('page.jpg', 1920, 1080);
    $tallPage = UploadedFile::fake()->image('tall.jpg', 1000, 1400);
    $this->mock(ConvertDocumentToImages::class)
        ->shouldReceive('handle')
        ->andReturn([$page->getRealPath(), $tallPage->getRealPath()]);
    $presentation = Presentation::factory()->create(['status' => PresentationStatus::Importing]);

    ImportPresentation::dispatchSync($presentation, 'imports/deck.pptx');

    $slides = $presentation->fresh()->slides;
    expect($presentation->fresh()->status)->toBe(PresentationStatus::Ready)
        ->and($slides)->toHaveCount(2)
        ->and($slides[0]->notes)->toBe("Welcome everyone\nSecond line")
        ->and($slides[0]->content['fit'])->toBe('contain')
        ->and($slides[1]->notes)->toBe('')
        ->and($slides[1]->content['fit'])->toBe('width');
    Storage::disk('public')->assertExists($slides[0]->content['path']);
    Storage::disk('local')->assertMissing('imports/deck.pptx');
});

it('reads no notes from a damaged file', function () {
    Storage::disk('local')->put('damaged.pptx', 'not a zip');

    expect((new ReadSpeakerNotes)->handle(Storage::disk('local')->path('damaged.pptx')))->toBe([]);
});

it('shows why an import failed', function (Throwable $exception, string $message) {
    Storage::disk('local')->put('imports/deck.pdf', 'pdf');
    $presentation = Presentation::factory()->create(['status' => PresentationStatus::Importing]);

    (new ImportPresentation($presentation, 'imports/deck.pdf'))->failed($exception);

    expect($presentation->fresh()->status)->toBe(PresentationStatus::Failed)
        ->and($presentation->fresh()->import_error)->toBe($message);
    Storage::disk('local')->assertMissing('imports/deck.pdf');
})->with([
    'known problem' => [new DocumentConversionException('Damaged file.'), 'Damaged file.'],
    'unexpected problem' => [new RuntimeException('secret path'), 'Something went wrong while reading this file. Try exporting it as a PDF and uploading that.'],
]);

it('reports a document that cannot be converted', function () {
    config(['services.converters.pdftoppm' => 'pdftoppm']);
    Process::fake(['*' => Process::result(exitCode: 1)]);

    (new ConvertDocumentToImages)->handle('/tmp/deck.pdf', Storage::disk('local')->path('work'));
})->throws(DocumentConversionException::class, 'This file could not be read. It may be damaged or protected with a password.');
