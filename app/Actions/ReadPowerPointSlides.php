<?php

namespace App\Actions;

use App\Enums\AspectRatio;
use App\Exceptions\DocumentConversionException;
use App\Models\Presentation;
use DOMDocument;
use DOMElement;
use DOMXPath;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use ZipArchive;

/**
 * Turn the slides of a .pptx file into slides with text, shapes, pictures and
 * tables that can be changed, as far as they have a match in Laraslides.
 */
class ReadPowerPointSlides
{
    private const string A = 'http://schemas.openxmlformats.org/drawingml/2006/main';

    private const string P = 'http://schemas.openxmlformats.org/presentationml/2006/main';

    private const string R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

    /**
     * The width of every slide in Laraslides.
     */
    private const int SLIDE_WIDTH = 1280;

    /**
     * English Metric Units in one pixel at 96 pixels per inch.
     */
    private const int EMU_PER_PIXEL = 9525;

    private const array SHAPES = [
        'rect' => 'rect',
        'roundRect' => 'rounded',
        'snipRoundRect' => 'snip',
        'ellipse' => 'ellipse',
        'triangle' => 'triangle',
        'rtTriangle' => 'right-triangle',
        'diamond' => 'diamond',
        'hexagon' => 'hexagon',
        'octagon' => 'octagon',
        'star5' => 'star',
        'star4' => 'star4',
        'star6' => 'star6',
        'heart' => 'heart',
        'rightArrow' => 'arrow',
        'chevron' => 'chevron',
        'homePlate' => 'step',
        'wedgeRectCallout' => 'rect-callout',
        'wedgeRoundRectCallout' => 'callout',
        'flowChartTerminator' => 'pill',
        'flowChartProcess' => 'process',
        'flowChartAlternateProcess' => 'rounded',
        'flowChartDecision' => 'decision',
        'flowChartPredefinedProcess' => 'predefined',
        'flowChartMultidocument' => 'multi-document',
        'flowChartManualInput' => 'manual-input',
        'flowChartManualOperation' => 'manual-operation',
        'flowChartPreparation' => 'preparation',
        'flowChartDelay' => 'delay',
        'flowChartDisplay' => 'display',
        'flowChartOnlineStorage' => 'stored-data',
        'flowChartInternalStorage' => 'internal-storage',
        'flowChartPunchedCard' => 'card',
        'flowChartPunchedTape' => 'tape',
        'flowChartOffpageConnector' => 'off-page',
        'flowChartMerge' => 'merge',
        'flowChartSummingJunction' => 'summing-junction',
        'flowChartOr' => 'or',
        'flowChartConnector' => 'ellipse',
        'pentagon' => 'pentagon',
        'trapezoid' => 'trapezoid',
        'snip1Rect' => 'snip',
        'plus' => 'plus',
        'donut' => 'donut',
        'frame' => 'frame',
        'cube' => 'cube',
        'moon' => 'moon',
        'lightningBolt' => 'lightning',
        'teardrop' => 'teardrop',
        'leftArrow' => 'left-arrow',
        'upArrow' => 'up-arrow',
        'downArrow' => 'down-arrow',
        'leftRightArrow' => 'double-arrow',
        'upDownArrow' => 'up-down-arrow',
        'quadArrow' => 'quad-arrow',
        'notchedRightArrow' => 'notched-arrow',
        'bentArrow' => 'bent-arrow',
        'wedgeEllipseCallout' => 'oval-callout',
        'leftBrace' => 'brace-left',
        'rightBrace' => 'brace-right',
        'leftBracket' => 'bracket-left',
        'rightBracket' => 'bracket-right',
        'flowChartInputOutput' => 'parallelogram',
        'parallelogram' => 'parallelogram',
        'can' => 'cylinder',
        'flowChartMagneticDisk' => 'cylinder',
        'flowChartDocument' => 'document',
        'cloud' => 'cloud',
        'line' => 'line',
        'straightConnector1' => 'arrow-line',
    ];

    private const array FONTS = [
        'arial' => 'arial',
        'helvetica' => 'arial',
        'georgia' => 'georgia',
        'times new roman' => 'times',
        'times' => 'times',
        'verdana' => 'verdana',
        'courier new' => 'mono',
        'consolas' => 'mono',
    ];

    private ZipArchive $archive;

    private Presentation $presentation;

    /**
     * Pixels in Laraslides for one English Metric Unit.
     */
    private float $scale = 1;

    /**
     * @var array<string, string>
     */
    private array $themeColors = [];

    /**
     * @var array<string, DOMXPath|null>
     */
    private array $documents = [];

    /**
     * Read every visible slide, in order.
     *
     * @return array{aspect: AspectRatio, slides: list<array{elements: list<array<string, mixed>>, background?: array<string, string>}>}
     *
     * @throws DocumentConversionException
     */
    public function handle(string $path, Presentation $presentation): array
    {
        $this->archive = new ZipArchive;
        $this->presentation = $presentation;
        $this->documents = [];

        if ($this->archive->open($path, ZipArchive::RDONLY) !== true) {
            throw new DocumentConversionException('This PowerPoint file could not be opened. It may be damaged.');
        }

        try {
            $deck = $this->document('ppt/presentation.xml')
                ?? throw new DocumentConversionException('This file has no slides that can be read.');
            $size = $this->first($deck, '/p:presentation/p:sldSz');
            $width = (int) ($size?->getAttribute('cx') ?: 12192000);
            $height = (int) ($size?->getAttribute('cy') ?: 6858000);
            $this->scale = self::SLIDE_WIDTH / $width;
            $this->themeColors = $this->readThemeColors();
            $slides = [];

            foreach ($this->slideFiles($deck) as $file) {
                $slide = $this->readSlide($file);

                if ($slide !== null) {
                    $slides[] = $slide;
                }
            }
        } finally {
            $this->archive->close();
        }

        if ($slides === []) {
            throw new DocumentConversionException('This file has no slides that can be read.');
        }

        return ['aspect' => $this->nearestAspect($width / $height), 'slides' => $slides];
    }

    private function nearestAspect(float $ratio): AspectRatio
    {
        $best = AspectRatio::Wide;
        $distance = INF;

        foreach (AspectRatio::cases() as $aspect) {
            [$across, $down] = array_map(intval(...), explode(':', $aspect->value));
            $difference = abs($across / $down - $ratio);

            if ($difference < $distance) {
                [$best, $distance] = [$aspect, $difference];
            }
        }

        return $best;
    }

    /**
     * @return list<string>
     */
    private function slideFiles(DOMXPath $deck): array
    {
        $targets = $this->relationships('ppt/presentation.xml');
        $files = [];

        foreach ($deck->query('/p:presentation/p:sldIdLst/p:sldId') ?: [] as $slideId) {
            $target = $targets[$slideId instanceof DOMElement ? $slideId->getAttributeNS(self::R, 'id') : '']['target'] ?? null;

            if ($target !== null) {
                $files[] = $target;
            }
        }

        return $files;
    }

    /**
     * @return array{elements: list<array<string, mixed>>, background?: array<string, string>}|null
     */
    private function readSlide(string $file): ?array
    {
        $slide = $this->document($file);
        $root = $slide?->document->documentElement;

        if ($slide === null || $root === null || in_array($root->getAttribute('show'), ['0', 'false'], true)) {
            return null;
        }

        $layoutFile = $this->related($file, 'slideLayout');
        $masterFile = $layoutFile === null ? null : $this->related($layoutFile, 'slideMaster');
        $context = ['slide' => $file, 'layout' => $layoutFile, 'master' => $masterFile];
        $elements = [];

        // Shapes and pictures on the master and layout show on every slide.
        if ($root->getAttribute('showMasterSp') !== '0') {
            foreach (array_filter([$masterFile, $layoutFile]) as $source) {
                $sourceRoot = $this->document($source)?->document->documentElement;

                if ($source === $masterFile && $this->document($layoutFile)?->document->documentElement?->getAttribute('showMasterSp') === '0') {
                    continue;
                }

                if ($sourceRoot !== null) {
                    foreach ($this->readTree($source, '/*/p:cSld/p:spTree', $context, decorationsOnly: true) as $element) {
                        $elements[] = [...$element, 'locked' => true];
                    }
                }
            }
        }

        array_push($elements, ...$this->readTree($file, '/p:sld/p:cSld/p:spTree', $context));

        $content = ['elements' => $elements];
        $background = $this->background($file) ?? ($layoutFile ? $this->background($layoutFile) : null) ?? ($masterFile ? $this->background($masterFile) : null);

        if ($background !== null) {
            $content['background'] = $background;
        }

        return $content;
    }

    /**
     * @param  array{slide: string, layout: string|null, master: string|null}  $context
     * @param  array{x: float, y: float, scaleX: float, scaleY: float}  $transform
     * @return list<array<string, mixed>>
     */
    private function readTree(string $file, string $path, array $context, bool $decorationsOnly = false, array $transform = ['x' => 0, 'y' => 0, 'scaleX' => 1, 'scaleY' => 1], ?string $group = null): array
    {
        $xpath = $this->document($file);
        $tree = $xpath === null ? null : $this->first($xpath, $path);

        return $tree === null ? [] : $this->readChildren($file, $tree, $context, $decorationsOnly, $transform, $group);
    }

    /**
     * @param  array{slide: string, layout: string|null, master: string|null}  $context
     * @param  array{x: float, y: float, scaleX: float, scaleY: float}  $transform
     * @return list<array<string, mixed>>
     */
    private function readChildren(string $file, DOMElement $tree, array $context, bool $decorationsOnly, array $transform, ?string $group): array
    {
        $xpath = $this->document($file);
        $elements = [];

        foreach ($tree->childNodes as $node) {
            if (! $node instanceof DOMElement || $node->namespaceURI !== self::P) {
                continue;
            }

            $isPlaceholder = $xpath !== null && $this->first($xpath, './*/p:nvPr/p:ph', $node) !== null;

            if ($decorationsOnly && $isPlaceholder) {
                continue;
            }

            $read = match ($node->localName) {
                'sp' => $this->readShape($file, $node, $context, $transform),
                'cxnSp' => $this->readShape($file, $node, $context, $transform, isConnector: true),
                'pic' => $this->readPicture($file, $node, $transform),
                'graphicFrame' => $this->readTable($file, $node, $transform),
                'grpSp' => $this->readGroup($file, $node, $context, $decorationsOnly, $transform),
                default => [],
            };

            foreach ($read as $element) {
                $elements[] = $group !== null && ! isset($element['group']) ? [...$element, 'group' => $group] : $element;
            }
        }

        return $elements;
    }

    /**
     * @param  array{slide: string, layout: string|null, master: string|null}  $context
     * @param  array{x: float, y: float, scaleX: float, scaleY: float}  $transform
     * @return list<array<string, mixed>>
     */
    private function readGroup(string $file, DOMElement $node, array $context, bool $decorationsOnly, array $transform): array
    {
        $xpath = $this->document($file);
        $frame = $xpath === null ? null : $this->first($xpath, './p:grpSpPr/a:xfrm', $node);

        if ($frame === null) {
            return [];
        }

        $offset = $this->first($xpath, './a:off', $frame);
        $extent = $this->first($xpath, './a:ext', $frame);
        $childOffset = $this->first($xpath, './a:chOff', $frame);
        $childExtent = $this->first($xpath, './a:chExt', $frame);
        $scaleX = (float) ($extent?->getAttribute('cx') ?: 1) / max(1, (float) ($childExtent?->getAttribute('cx') ?: 1));
        $scaleY = (float) ($extent?->getAttribute('cy') ?: 1) / max(1, (float) ($childExtent?->getAttribute('cy') ?: 1));
        $inner = [
            'x' => $transform['x'] + $transform['scaleX'] * ((float) $offset?->getAttribute('x') - (float) $childOffset?->getAttribute('x') * $scaleX),
            'y' => $transform['y'] + $transform['scaleY'] * ((float) $offset?->getAttribute('y') - (float) $childOffset?->getAttribute('y') * $scaleY),
            'scaleX' => $transform['scaleX'] * $scaleX,
            'scaleY' => $transform['scaleY'] * $scaleY,
        ];

        return $this->readChildren($file, $node, $context, $decorationsOnly, $inner, (string) Str::uuid());
    }

    /**
     * The place and size of an item, in pixels on a Laraslides slide.
     *
     * @param  array{x: float, y: float, scaleX: float, scaleY: float}  $transform
     * @return array{x: int, y: int, width: int, height: int, rotation?: int}|null
     */
    private function frame(?DOMElement $xfrm, array $transform): ?array
    {
        $xpath = $xfrm?->ownerDocument === null ? null : $this->withNamespaces(new DOMXPath($xfrm->ownerDocument));
        $offset = $xpath === null ? null : $this->first($xpath, './a:off', $xfrm);
        $extent = $xpath === null ? null : $this->first($xpath, './a:ext', $xfrm);

        if ($offset === null || $extent === null) {
            return null;
        }

        $frame = [
            'x' => (int) round(($transform['x'] + $transform['scaleX'] * (float) $offset->getAttribute('x')) * $this->scale),
            'y' => (int) round(($transform['y'] + $transform['scaleY'] * (float) $offset->getAttribute('y')) * $this->scale),
            'width' => max(1, (int) round($transform['scaleX'] * (float) $extent->getAttribute('cx') * $this->scale)),
            'height' => max(1, (int) round($transform['scaleY'] * (float) $extent->getAttribute('cy') * $this->scale)),
        ];
        $rotation = (int) round((int) $xfrm->getAttribute('rot') / 60000) % 360;

        return $rotation !== 0 ? [...$frame, 'rotation' => ($rotation + 360) % 360] : $frame;
    }

    /**
     * @param  array{slide: string, layout: string|null, master: string|null}  $context
     * @param  array{x: float, y: float, scaleX: float, scaleY: float}  $transform
     * @return list<array<string, mixed>>
     */
    private function readShape(string $file, DOMElement $node, array $context, array $transform, bool $isConnector = false): array
    {
        $xpath = $this->document($file);

        if ($xpath === null) {
            return [];
        }

        $placeholder = $this->first($xpath, './*/p:nvPr/p:ph', $node);
        $inherited = $placeholder === null ? [] : $this->inheritedPlaceholders($placeholder, $context);
        $xfrm = $this->first($xpath, './p:spPr/a:xfrm', $node);

        foreach ($inherited as [$source, $shape]) {
            $sourceXpath = $this->document($source);
            $xfrm ??= $sourceXpath === null ? null : $this->first($sourceXpath, './p:spPr/a:xfrm', $shape);
        }

        // A place taken from the layout is not inside a group on this slide.
        $frame = $this->frame($xfrm, $xfrm?->ownerDocument === $node->ownerDocument ? $transform : ['x' => 0, 'y' => 0, 'scaleX' => 1, 'scaleY' => 1]);

        if ($frame === null) {
            return [];
        }

        $geometry = $this->first($xpath, './p:spPr/a:prstGeom', $node)?->getAttribute('prst') ?: ($isConnector ? 'line' : 'rect');
        $fill = $this->fill($xpath, $node);
        $outline = $this->outline($xpath, $node);
        $text = $this->readText($file, $node, $inherited, $placeholder, $context);
        $isLine = in_array($geometry, ['line', 'straightConnector1', 'bentConnector3', 'curvedConnector3'], true) || $isConnector;

        if ($placeholder !== null && $text === null) {
            return [];
        }

        $element = ['id' => (string) Str::uuid(), ...$frame];

        if ($isLine) {
            return [[
                ...$element,
                'type' => 'shape',
                'shape' => $geometry === 'straightConnector1' ? 'arrow-line' : 'line',
                // A line has no height; give it room for its thickness.
                'y' => $element['y'] + intdiv($element['height'], 2) - 20,
                'height' => 40,
                'fill' => $outline['color'] ?? $this->themeColor('tx1'),
                'outlineWidth' => $outline['width'] ?? 3,
            ]];
        }

        if ($fill === null && $outline === null) {
            return $text === null ? [] : [[...$element, 'type' => 'text', ...$text]];
        }

        return [[
            ...$element,
            'type' => 'shape',
            'shape' => self::SHAPES[$geometry] ?? 'rect',
            'fill' => $fill,
            ...($outline !== null ? ['outline' => $outline['color'], 'outlineWidth' => $outline['width']] : []),
            ...($text ?? []),
        ]];
    }

    /**
     * The placeholders on the layout and master that a placeholder takes its
     * place and look from, nearest first.
     *
     * @param  array{slide: string, layout: string|null, master: string|null}  $context
     * @return list<array{0: string, 1: DOMElement}>
     */
    private function inheritedPlaceholders(DOMElement $placeholder, array $context): array
    {
        $type = $placeholder->getAttribute('type') ?: 'body';
        $index = $placeholder->getAttribute('idx');
        $family = in_array($type, ['title', 'ctrTitle'], true) ? 'title' : 'body';
        $found = [];

        foreach (array_filter([$context['layout'], $context['master']]) as $source) {
            $xpath = $this->document($source);

            foreach ($xpath?->query('/*/p:cSld/p:spTree//p:sp[./*/p:nvPr/p:ph]') ?: [] as $shape) {
                if (! $shape instanceof DOMElement) {
                    continue;
                }

                $other = $this->first($xpath, './*/p:nvPr/p:ph', $shape);
                $otherType = $other?->getAttribute('type') ?: 'body';
                $otherFamily = in_array($otherType, ['title', 'ctrTitle'], true) ? 'title' : 'body';
                $matches = ($index !== '' && $other?->getAttribute('idx') === $index)
                    || $otherType === $type
                    || ($source === $context['master'] && $otherFamily === $family);

                if ($matches) {
                    $found[] = [$source, $shape];
                    break;
                }
            }
        }

        return $found;
    }

    /**
     * @param  list<array{0: string, 1: DOMElement}>  $inherited
     * @param  array{slide: string, layout: string|null, master: string|null}  $context
     * @return array<string, mixed>|null
     */
    private function readText(string $file, DOMElement $node, array $inherited, ?DOMElement $placeholder, array $context): ?array
    {
        $xpath = $this->document($file);
        $body = $xpath === null ? null : $this->first($xpath, './p:txBody', $node);

        if ($body === null) {
            return null;
        }

        $type = $placeholder?->getAttribute('type') ?: ($placeholder !== null ? 'body' : null);
        $isTitle = in_array($type, ['title', 'ctrTitle'], true);
        $defaults = $this->textDefaults($inherited, $context['master'], $isTitle, $placeholder !== null);
        $fontScale = (float) ($this->first($xpath, './a:bodyPr/a:normAutofit', $body)?->getAttribute('fontScale') ?: 100000) / 100000;
        $lines = [];
        $runs = [];
        $offset = 0;
        $list = null;
        $align = null;
        $lineHeight = null;

        foreach ($xpath->query('./a:p', $body) ?: [] as $paragraph) {
            if (! $paragraph instanceof DOMElement) {
                continue;
            }

            $settings = $this->first($xpath, './a:pPr', $paragraph);
            $align ??= ['l' => 'left', 'ctr' => 'center', 'r' => 'right', 'just' => 'left'][$settings?->getAttribute('algn') ?? ''] ?? null;
            $spacing = $this->first($xpath, './a:pPr/a:lnSpc/a:spcPct', $paragraph)?->getAttribute('val');
            $lineHeight ??= $spacing ? round((int) $spacing / 100000 * 1.2, 2) : null;

            if ($settings !== null && $this->first($xpath, './a:buAutoNum', $settings) !== null) {
                $list ??= 'number';
            } elseif ($settings !== null && $this->first($xpath, './a:buChar', $settings) !== null) {
                $list ??= 'bullet';
            } elseif ($defaults['bullets'] && ($settings === null || $this->first($xpath, './a:buNone', $settings) === null)) {
                $list ??= 'bullet';
            }

            $line = '';

            foreach ($paragraph->childNodes as $part) {
                if (! $part instanceof DOMElement) {
                    continue;
                }

                if ($part->localName === 'br') {
                    $line .= ' ';

                    continue;
                }

                if (! in_array($part->localName, ['r', 'fld'], true)) {
                    continue;
                }

                $words = $this->first($xpath, './a:t', $part)->textContent ?? '';

                if ($words === '') {
                    continue;
                }

                $style = $this->runStyle($xpath, $this->first($xpath, './a:rPr', $part), $defaults, $fontScale);
                $runs[] = ['start' => $offset + mb_strlen($line), 'end' => $offset + mb_strlen($line) + mb_strlen($words), 'style' => $style];
                $line .= $words;
            }

            $lines[] = $line;
            $offset += mb_strlen($line) + 1;
        }

        $text = implode("\n", $lines);

        if (trim($text) === '') {
            return null;
        }

        $base = $runs[0]['style'] ?? $this->runStyle($xpath, null, $defaults, $fontScale);
        $marks = [];

        foreach ($runs as $run) {
            $style = $run['style'];

            // Letters that are not bold in bold text must say so.
            foreach (['bold', 'italic', 'underline'] as $key) {
                if (($base[$key] ?? false) && ! isset($style[$key])) {
                    $style[$key] = false;
                }
            }

            $different = array_diff_assoc(
                array_map(fn (mixed $value): mixed => is_bool($value) ? (int) $value : $value, $style),
                array_map(fn (mixed $value): mixed => is_bool($value) ? (int) $value : $value, $base),
            );
            $different = array_intersect_key($style, $different);

            if ($different !== []) {
                $marks[] = ['start' => $run['start'], 'end' => $run['end'], ...$different];
            }
        }

        $anchor = $this->first($xpath, './a:bodyPr', $body)?->getAttribute('anchor') ?: $defaults['anchor'];

        return array_filter([
            'text' => $text,
            'marks' => $marks ?: null,
            'size' => $base['size'],
            'bold' => ($base['bold'] ?? false) ?: null,
            'italic' => ($base['italic'] ?? false) ?: null,
            'underline' => ($base['underline'] ?? false) ?: null,
            'color' => $base['color'] ?? null,
            'font' => $base['font'] ?? ($isTitle ? 'heading' : null),
            'align' => $align ?? $defaults['align'],
            'valign' => ['t' => 'top', 'ctr' => 'middle', 'b' => 'bottom'][$anchor] ?? null,
            'list' => $list,
            'lineHeight' => $lineHeight,
            'role' => $isTitle ? 'heading' : null,
        ], fn (mixed $value): bool => $value !== null);
    }

    /**
     * What text in a placeholder looks like when it does not say so itself.
     *
     * @param  list<array{0: string, 1: DOMElement}>  $inherited
     * @return array{size: float, color: string|null, align: string|null, anchor: string, bullets: bool, bold: bool}
     */
    private function textDefaults(array $inherited, ?string $master, bool $isTitle, bool $isPlaceholder): array
    {
        $size = null;
        $color = null;
        $align = null;
        $anchor = null;
        $bold = false;

        foreach ($inherited as [$source, $shape]) {
            $xpath = $this->document($source);

            if ($xpath === null) {
                continue;
            }

            $level = $this->first($xpath, './p:txBody/a:lstStyle/a:lvl1pPr', $shape);
            $size ??= ($sz = $level === null ? null : $this->first($xpath, './a:defRPr', $level)?->getAttribute('sz')) ? (int) $sz / 100 : null;
            $align ??= $level?->getAttribute('algn') ?: null;
            $anchor ??= $this->first($xpath, './p:txBody/a:bodyPr', $shape)?->getAttribute('anchor') ?: null;
        }

        $styles = $master === null ? null : $this->document($master);
        $style = match (true) {
            $isTitle => 'titleStyle',
            $isPlaceholder => 'bodyStyle',
            default => 'otherStyle',
        };
        $level = $styles === null ? null : $this->first($styles, "/*/p:txStyles/p:$style/a:lvl1pPr");

        if ($level !== null) {
            $defaults = $this->first($styles, './a:defRPr', $level);
            $size ??= ($sz = $defaults?->getAttribute('sz')) ? (int) $sz / 100 : null;
            $align ??= $level->getAttribute('algn') ?: null;
            $color = $this->textColor($styles, $defaults);
            $bold = $defaults?->getAttribute('b') === '1';
        }

        return [
            'size' => $size ?? ($isTitle ? 44 : ($isPlaceholder ? 28 : 18)),
            'color' => $color ?? ($isPlaceholder ? null : $this->themeColor('tx1')),
            'align' => ['l' => 'left', 'ctr' => 'center', 'r' => 'right'][$align ?? ''] ?? null,
            'anchor' => $anchor ?? ($isTitle ? 'ctr' : 't'),
            'bullets' => $isPlaceholder && ! $isTitle,
            'bold' => $bold,
        ];
    }

    /**
     * @param  array{size: float, color: string|null, bold: bool}  $defaults
     * @return array<string, mixed>
     */
    private function runStyle(DOMXPath $xpath, ?DOMElement $properties, array $defaults, float $fontScale): array
    {
        $points = ($properties?->getAttribute('sz') ? (int) $properties->getAttribute('sz') / 100 : $defaults['size']) * $fontScale;
        $typeface = $properties === null ? '' : mb_strtolower($this->first($xpath, './a:latin', $properties)?->getAttribute('typeface') ?? '');

        return array_filter([
            'size' => max(8, (int) round($points * 96 / 72 * $this->scale * self::EMU_PER_PIXEL)),
            'bold' => $properties?->hasAttribute('b') ? $properties->getAttribute('b') === '1' : $defaults['bold'],
            'italic' => $properties?->getAttribute('i') === '1',
            'underline' => ! in_array($properties?->getAttribute('u') ?? 'none', ['', 'none'], true),
            'color' => $this->textColor($xpath, $properties) ?? $defaults['color'],
            'font' => self::FONTS[$typeface] ?? null,
        ], fn (mixed $value): bool => $value !== null && $value !== false);
    }

    /**
     * The color of text, which PowerPoint keeps in a solid fill.
     */
    private function textColor(DOMXPath $xpath, ?DOMElement $properties): ?string
    {
        $fill = $properties === null ? null : $this->first($xpath, './a:solidFill', $properties);

        return $fill === null ? null : $this->color($xpath, $fill);
    }

    /**
     * The fill of a shape as a hex color, or null when it has none.
     */
    private function fill(DOMXPath $xpath, DOMElement $node): ?string
    {
        $properties = $this->first($xpath, './p:spPr', $node);

        if ($properties === null || $this->first($xpath, './a:noFill', $properties) !== null) {
            return null;
        }

        $solid = $this->first($xpath, './a:solidFill', $properties);

        if ($solid !== null) {
            return $this->color($xpath, $solid);
        }

        if ($this->first($xpath, './a:gradFill|./a:pattFill', $properties) !== null) {
            $first = $this->first($xpath, './/a:gs', $properties);

            return $first === null ? null : $this->color($xpath, $first);
        }

        $reference = $this->first($xpath, './p:style/a:fillRef', $node);

        return $reference !== null && (int) $reference->getAttribute('idx') > 0 ? $this->color($xpath, $reference) : null;
    }

    /**
     * @return array{color: string, width: int}|null
     */
    private function outline(DOMXPath $xpath, DOMElement $node): ?array
    {
        $line = $this->first($xpath, './p:spPr/a:ln', $node);

        if ($line !== null && $this->first($xpath, './a:noFill', $line) !== null) {
            return null;
        }

        $solid = $line === null ? null : $this->first($xpath, './a:solidFill', $line);
        $color = $solid !== null ? $this->color($xpath, $solid) : null;

        if ($color === null) {
            $reference = $this->first($xpath, './p:style/a:lnRef', $node);
            $color = $reference !== null && (int) $reference->getAttribute('idx') > 0 ? $this->color($xpath, $reference) : null;
        }

        if ($color === null) {
            return null;
        }

        $width = (int) ($line?->getAttribute('w') ?: 12700);

        return ['color' => $color, 'width' => max(1, (int) round($width * $this->scale))];
    }

    /**
     * The color inside an element, as #rrggbb.
     */
    private function color(DOMXPath $xpath, DOMElement $container): ?string
    {
        $value = $this->first($xpath, './a:srgbClr|./a:schemeClr|./a:sysClr|./a:prstClr', $container);

        if ($value === null) {
            return null;
        }

        $hex = match ($value->localName) {
            'srgbClr' => $value->getAttribute('val'),
            'sysClr' => $value->getAttribute('lastClr') ?: ($value->getAttribute('val') === 'window' ? 'FFFFFF' : '000000'),
            'schemeClr' => ltrim($this->themeColor($value->getAttribute('val')) ?? '', '#'),
            default => ['black' => '000000', 'white' => 'FFFFFF', 'red' => 'FF0000', 'blue' => '0000FF', 'green' => '008000'][$value->getAttribute('val')] ?? null,
        };

        if ($hex === null || ! preg_match('/^[0-9A-Fa-f]{6}$/', $hex)) {
            return null;
        }

        $modulate = $this->first($xpath, './a:lumMod', $value)?->getAttribute('val');
        $offset = $this->first($xpath, './a:lumOff', $value)?->getAttribute('val');

        if ($modulate !== null || $offset !== null) {
            $hex = $this->adjustLightness($hex, (int) ($modulate ?? 100000) / 100000, (int) ($offset ?? 0) / 100000);
        }

        return '#'.strtolower($hex);
    }

    private function adjustLightness(string $hex, float $modulate, float $offset): string
    {
        [$red, $green, $blue] = array_map(fn (string $part): float => hexdec($part) / 255, str_split($hex, 2));
        $high = max($red, $green, $blue);
        $low = min($red, $green, $blue);
        $lightness = ($high + $low) / 2;
        $saturation = 0.0;
        $hue = 0.0;

        if ($high !== $low) {
            $range = $high - $low;
            $saturation = $lightness > 0.5 ? $range / (2 - $high - $low) : $range / ($high + $low);
            $hue = match ($high) {
                $red => ($green - $blue) / $range + ($green < $blue ? 6 : 0),
                $green => ($blue - $red) / $range + 2,
                default => ($red - $green) / $range + 4,
            } / 6;
        }

        $lightness = min(1, max(0, $lightness * $modulate + $offset));
        $channel = function (float $shift) use ($hue, $saturation, $lightness): string {
            $upper = $lightness < 0.5 ? $lightness * (1 + $saturation) : $lightness + $saturation - $lightness * $saturation;
            $lower = 2 * $lightness - $upper;
            $position = fmod($hue + $shift + 1, 1);
            $value = match (true) {
                $position < 1 / 6 => $lower + ($upper - $lower) * 6 * $position,
                $position < 1 / 2 => $upper,
                $position < 2 / 3 => $lower + ($upper - $lower) * (2 / 3 - $position) * 6,
                default => $lower,
            };

            return str_pad(dechex((int) round($value * 255)), 2, '0', STR_PAD_LEFT);
        };

        return $channel(1 / 3).$channel(0).$channel(-1 / 3);
    }

    private function themeColor(string $name): ?string
    {
        $name = ['tx1' => 'dk1', 'bg1' => 'lt1', 'tx2' => 'dk2', 'bg2' => 'lt2', 'phClr' => 'accent1'][$name] ?? $name;

        return $this->themeColors[$name] ?? null;
    }

    /**
     * @return array<string, string>
     */
    private function readThemeColors(): array
    {
        $colors = [];
        $theme = null;

        foreach ($this->archive->count() > 0 ? range(0, $this->archive->count() - 1) : [] as $index) {
            $name = (string) $this->archive->getNameIndex($index);

            if (preg_match('#^ppt/theme/theme\d+\.xml$#', $name)) {
                $theme = $name;
                break;
            }
        }

        $xpath = $theme === null ? null : $this->document($theme);

        foreach ($xpath?->query('//a:clrScheme/*') ?: [] as $color) {
            if ($color instanceof DOMElement) {
                $value = $this->first($xpath, './a:srgbClr', $color)?->getAttribute('val')
                    ?? $this->first($xpath, './a:sysClr', $color)?->getAttribute('lastClr');

                if ($value) {
                    $colors[$color->localName] = '#'.strtolower($value);
                }
            }
        }

        return $colors;
    }

    /**
     * @param  array{x: float, y: float, scaleX: float, scaleY: float}  $transform
     * @return list<array<string, mixed>>
     */
    private function readPicture(string $file, DOMElement $node, array $transform): array
    {
        $xpath = $this->document($file);
        $frame = $xpath === null ? null : $this->frame($this->first($xpath, './p:spPr/a:xfrm', $node), $transform);
        $blip = $xpath === null ? null : $this->first($xpath, './p:blipFill/a:blip', $node);
        $path = $blip === null ? null : $this->storeMedia($file, $blip->getAttributeNS(self::R, 'embed'));

        if ($frame === null || $path === null) {
            return [];
        }

        $element = ['id' => (string) Str::uuid(), 'type' => 'image', ...$frame, 'image' => $path, 'fit' => 'cover'];
        $source = $this->first($xpath, './p:blipFill/a:srcRect', $node);

        if ($source !== null && $source->attributes->length > 0) {
            $left = (int) $source->getAttribute('l') / 100000;
            $top = (int) $source->getAttribute('t') / 100000;
            $width = 1 - $left - (int) $source->getAttribute('r') / 100000;
            $height = 1 - $top - (int) $source->getAttribute('b') / 100000;

            if ($width > 0 && $height > 0) {
                $element['crop'] = ['x' => round($left, 3), 'y' => round($top, 3), 'width' => round($width, 3), 'height' => round($height, 3)];
            }
        }

        return [$element];
    }

    /**
     * @param  array{x: float, y: float, scaleX: float, scaleY: float}  $transform
     * @return list<array<string, mixed>>
     */
    private function readTable(string $file, DOMElement $node, array $transform): array
    {
        $xpath = $this->document($file);
        $table = $xpath === null ? null : $this->first($xpath, './a:graphic/a:graphicData/a:tbl', $node);
        $frame = $table === null ? null : $this->frame($this->first($xpath, './p:xfrm', $node), $transform);

        if ($table === null || $frame === null) {
            return [];
        }

        $rows = [];

        foreach ($this->all($xpath, './a:tr', $table) as $row) {
            $cells = [];

            foreach ($this->all($xpath, './a:tc', $row) as $cell) {
                $paragraphs = array_map(
                    fn (DOMElement $paragraph): string => trim($paragraph->textContent),
                    $this->all($xpath, './a:txBody/a:p', $cell),
                );
                $cells[] = implode("\n", array_filter($paragraphs, fn (string $line): bool => $line !== ''));
            }

            $rows[] = $cells;
        }

        $size = $this->first($xpath, './/a:rPr[@sz]', $table)?->getAttribute('sz');

        return $rows === [] ? [] : [[
            'id' => (string) Str::uuid(),
            'type' => 'table',
            ...$frame,
            'rows' => $rows,
            'hasHeader' => $this->first($xpath, './a:tblPr', $table)?->getAttribute('firstRow') === '1',
            'size' => max(10, (int) round(((int) ($size ?: 1800)) / 100 * 96 / 72 * $this->scale * self::EMU_PER_PIXEL)),
        ]];
    }

    /**
     * @return array<string, string>|null
     */
    private function background(string $file): ?array
    {
        $xpath = $this->document($file);
        $background = $xpath === null ? null : $this->first($xpath, '/*/p:cSld/p:bg');

        if ($background === null) {
            return null;
        }

        $properties = $this->first($xpath, './p:bgPr', $background);
        $blip = $properties === null ? null : $this->first($xpath, './a:blipFill/a:blip', $properties);

        if ($blip !== null) {
            $path = $this->storeMedia($file, $blip->getAttributeNS(self::R, 'embed'));

            return $path === null ? null : ['image' => $path];
        }

        $solid = $properties === null ? null : $this->first($xpath, './a:solidFill', $properties);
        $color = $solid !== null
            ? $this->color($xpath, $solid)
            : (($reference = $this->first($xpath, './p:bgRef', $background)) !== null ? $this->color($xpath, $reference) : null);

        return $color === null ? null : ['color' => $color];
    }

    /**
     * Copy a picture of the file to the presentation's folder.
     */
    private function storeMedia(string $file, string $relationshipId): ?string
    {
        $target = $this->relationships($file)[$relationshipId]['target'] ?? null;

        if ($target === null) {
            return null;
        }

        $bytes = $this->archive->getFromName($target);
        $size = $bytes === false ? false : @getimagesizefromstring($bytes);
        $extension = $size === false ? null : [IMAGETYPE_JPEG => 'jpg', IMAGETYPE_PNG => 'png', IMAGETYPE_GIF => 'gif', IMAGETYPE_WEBP => 'webp'][$size[2]] ?? null;

        if ($extension === null) {
            return null;
        }

        $path = "{$this->presentation->imageDirectory()}/".Str::random(40).".$extension";
        Storage::disk('public')->put($path, $bytes);

        return $path;
    }

    /**
     * The file that another file points to with a relationship of this type.
     */
    private function related(string $file, string $type): ?string
    {
        foreach ($this->relationships($file) as $relationship) {
            if (str_ends_with($relationship['type'], "/$type")) {
                return $relationship['target'];
            }
        }

        return null;
    }

    /**
     * The relationships of a file, with targets as paths in the archive.
     *
     * @return array<string, array{type: string, target: string}>
     */
    private function relationships(string $file): array
    {
        $relationshipsFile = dirname($file).'/_rels/'.basename($file).'.rels';
        $xml = $this->archive->getFromName($relationshipsFile);
        $document = new DOMDocument;

        if ($xml === false || ! @$document->loadXML($xml, LIBXML_NONET)) {
            return [];
        }

        $relationships = [];

        foreach ($document->getElementsByTagName('Relationship') as $element) {
            if ($element->getAttribute('TargetMode') === 'External') {
                continue;
            }

            $relationships[$element->getAttribute('Id')] = [
                'type' => $element->getAttribute('Type'),
                'target' => $this->resolve(dirname($file), $element->getAttribute('Target')),
            ];
        }

        return $relationships;
    }

    private function resolve(string $directory, string $target): string
    {
        $parts = [];

        foreach (explode('/', str_starts_with($target, '/') ? ltrim($target, '/') : "$directory/$target") as $part) {
            if ($part === '..') {
                array_pop($parts);
            } elseif ($part !== '.' && $part !== '') {
                $parts[] = $part;
            }
        }

        return implode('/', $parts);
    }

    private function document(string $file): ?DOMXPath
    {
        if (! array_key_exists($file, $this->documents)) {
            $xml = $this->archive->getFromName($file);
            $document = new DOMDocument;
            $this->documents[$file] = $xml !== false && $xml !== '' && @$document->loadXML($xml, LIBXML_NONET)
                ? $this->withNamespaces(new DOMXPath($document))
                : null;
        }

        return $this->documents[$file];
    }

    private function withNamespaces(DOMXPath $xpath): DOMXPath
    {
        $xpath->registerNamespace('a', self::A);
        $xpath->registerNamespace('p', self::P);
        $xpath->registerNamespace('r', self::R);

        return $xpath;
    }

    private function first(DOMXPath $xpath, string $expression, ?DOMElement $context = null): ?DOMElement
    {
        return $this->all($xpath, $expression, $context)[0] ?? null;
    }

    /**
     * The elements an expression finds, leaving out text and other nodes.
     *
     * @return list<DOMElement>
     */
    private function all(DOMXPath $xpath, string $expression, ?DOMElement $context = null): array
    {
        $nodes = $xpath->query($expression, $context);

        if ($nodes === false) {
            return [];
        }

        return array_values(array_filter(
            iterator_to_array($nodes),
            fn (mixed $node): bool => $node instanceof DOMElement,
        ));
    }
}
