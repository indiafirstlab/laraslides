<?php

namespace App\Actions;

use DOMDocument;
use DOMElement;
use DOMXPath;
use ZipArchive;

class ReadSpeakerNotes
{
    private const string RELATIONSHIPS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

    /**
     * Read the speaker notes of every visible slide in a .pptx file, in order.
     *
     * @return list<string>
     */
    public function handle(string $path): array
    {
        $archive = new ZipArchive;

        if ($archive->open($path, ZipArchive::RDONLY) !== true) {
            return [];
        }

        $targets = $this->relationships($archive, 'ppt/_rels/presentation.xml.rels');
        $notes = [];

        foreach ($this->query($archive, 'ppt/presentation.xml', '//*[local-name()="sldId"]') as $slideId) {
            $target = $targets[$slideId->getAttributeNS(self::RELATIONSHIPS, 'id')]['target'] ?? null;

            if ($target === null) {
                continue;
            }

            $slideFile = basename($target);
            $root = $this->query($archive, "ppt/slides/$slideFile", '/*')[0] ?? null;

            if ($root === null || in_array($root->getAttribute('show'), ['0', 'false'], true)) {
                continue;
            }

            $notes[] = $this->notesFor($archive, $slideFile);
        }

        $archive->close();

        return $notes;
    }

    private function notesFor(ZipArchive $archive, string $slideFile): string
    {
        foreach ($this->relationships($archive, "ppt/slides/_rels/$slideFile.rels") as $relationship) {
            if (! str_ends_with($relationship['type'], '/notesSlide')) {
                continue;
            }

            $paragraphs = $this->query(
                $archive,
                'ppt/notesSlides/'.basename($relationship['target']),
                '//*[local-name()="sp"][.//*[local-name()="ph" and @type="body"]]//*[local-name()="p"]',
            );

            return array_map(fn (DOMElement $paragraph): string => $paragraph->textContent, $paragraphs)
                    |> (fn ($x) => implode("\n", $x))
                    |> trim(...);
        }

        return '';
    }

    /**
     * @return array<string, array{type: string, target: string}>
     */
    private function relationships(ZipArchive $archive, string $file): array
    {
        $relationships = [];

        foreach ($this->query($archive, $file, '//*[local-name()="Relationship"]') as $element) {
            $relationships[$element->getAttribute('Id')] = [
                'type' => $element->getAttribute('Type'),
                'target' => $element->getAttribute('Target'),
            ];
        }

        return $relationships;
    }

    /**
     * @return list<DOMElement>
     */
    private function query(ZipArchive $archive, string $file, string $expression): array
    {
        $xml = $archive->getFromName($file);
        $document = new DOMDocument;

        if ($xml === false || $xml === '' || ! @$document->loadXML($xml, LIBXML_NONET)) {
            return [];
        }

        $nodes = new DOMXPath($document)->query($expression);

        return $nodes === false
            ? []
            : $nodes
                |> iterator_to_array(...)
                |> (fn ($x) => array_filter($x, fn ($node): bool => $node instanceof DOMElement))
                |> array_values(...);
    }
}
