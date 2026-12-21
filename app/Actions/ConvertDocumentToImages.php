<?php

namespace App\Actions;

use App\Exceptions\DocumentConversionException;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Process;
use Symfony\Component\Process\ExecutableFinder;

class ConvertDocumentToImages
{
    /**
     * Turn a PDF or PowerPoint file into one JPEG per page.
     *
     * @return list<string> Absolute image paths in page order.
     *
     * @throws DocumentConversionException
     */
    public function handle(string $documentPath, string $outputDirectory): array
    {
        File::ensureDirectoryExists($outputDirectory);

        $pdfPath = strtolower(pathinfo($documentPath, PATHINFO_EXTENSION)) === 'pdf'
            ? $documentPath
            : $this->convertToPdf($documentPath, $outputDirectory);

        $result = Process::timeout(180)->run([
            $this->findBinary('pdftoppm', 'Reading PDFs needs Poppler. Install it with "brew install poppler", then upload the file again.'),
            '-jpeg', '-jpegopt', 'quality=92',
            '-scale-to-x', '1920', '-scale-to-y', '-1',
            $pdfPath,
            "$outputDirectory/page",
        ]);

        $images = File::glob("$outputDirectory/page-*.jpg");

        if ($result->failed() || $images === []) {
            throw new DocumentConversionException('This file could not be read. It may be damaged or protected with a password.');
        }

        natsort($images);

        return array_values($images);
    }

    /**
     * @throws DocumentConversionException
     */
    private function convertToPdf(string $documentPath, string $outputDirectory): string
    {
        $result = Process::timeout(180)->run([
            $this->findBinary('soffice', 'Reading PowerPoint files needs LibreOffice. Install it, or export your slides as a PDF and upload that.'),
            '-env:UserInstallation=file://'.$outputDirectory.'/profile',
            '--headless',
            '--convert-to', 'pdf',
            '--outdir', $outputDirectory,
            $documentPath,
        ]);

        $pdfPath = $outputDirectory.'/'.pathinfo($documentPath, PATHINFO_FILENAME).'.pdf';

        if ($result->failed() || ! File::exists($pdfPath)) {
            throw new DocumentConversionException('LibreOffice could not open this PowerPoint file. Export it as a PDF and upload that instead.');
        }

        return $pdfPath;
    }

    /**
     * @throws DocumentConversionException
     */
    private function findBinary(string $name, string $missingMessage): string
    {
        $configured = config("services.converters.$name");

        return $configured
            ?: (new ExecutableFinder)->find($name, null, [
                '/opt/homebrew/bin',
                '/usr/local/bin',
                '/Applications/LibreOffice.app/Contents/MacOS',
            ])
            ?? throw new DocumentConversionException($missingMessage);
    }
}
