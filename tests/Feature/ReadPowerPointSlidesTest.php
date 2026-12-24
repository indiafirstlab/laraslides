<?php

use App\Actions\ReadPowerPointSlides;
use App\Enums\AspectRatio;
use App\Enums\PresentationStatus;
use App\Enums\SlideKind;
use App\Exceptions\DocumentConversionException;
use App\Jobs\ImportPresentation;
use App\Models\Presentation;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;

/**
 * Write a 4:3 PowerPoint file with one hidden slide and one slide that has a
 * title, a text box, a shape, a cropped picture, a table and a group.
 */
function writeEditablePptx(string $path): void
{
    $r = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
    $package = 'http://schemas.openxmlformats.org/package/2006/relationships';
    $namespaces = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="'.$r.'"';
    $box = fn (int $x, int $y, int $width, int $height): string => "<a:xfrm><a:off x=\"$x\" y=\"$y\"/><a:ext cx=\"$width\" cy=\"$height\"/></a:xfrm>";
    $relationships = fn (array $targets): string => "<Relationships xmlns=\"$package\">".implode('', array_map(
        fn (string $id, array $target): string => "<Relationship Id=\"$id\" Type=\"$r/{$target[0]}\" Target=\"{$target[1]}\"/>",
        array_keys($targets),
        $targets,
    )).'</Relationships>';
    $picture = UploadedFile::fake()->image('photo.png', 40, 30);

    $archive = new ZipArchive;
    $archive->open($path, ZipArchive::CREATE | ZipArchive::OVERWRITE);
    // 4:3 at 9144000 by 6858000 English Metric Units: 1280 pixels wide.
    $archive->addFromString('ppt/presentation.xml', "<p:presentation $namespaces><p:sldIdLst><p:sldId id=\"256\" r:id=\"rId2\"/><p:sldId id=\"257\" r:id=\"rId3\"/></p:sldIdLst><p:sldSz cx=\"9144000\" cy=\"6858000\"/></p:presentation>");
    $archive->addFromString('ppt/_rels/presentation.xml.rels', $relationships(['rId2' => ['slide', 'slides/slide1.xml'], 'rId3' => ['slide', 'slides/slide2.xml']]));
    $archive->addFromString('ppt/theme/theme1.xml', "<a:theme $namespaces><a:themeElements><a:clrScheme name=\"x\"><a:dk1><a:sysClr val=\"windowText\" lastClr=\"111111\"/></a:dk1><a:lt1><a:sysClr val=\"window\" lastClr=\"FFFFFF\"/></a:lt1><a:accent1><a:srgbClr val=\"4472C4\"/></a:accent1></a:clrScheme></a:themeElements></a:theme>");
    $archive->addFromString('ppt/slideMasters/slideMaster1.xml', "<p:sldMaster $namespaces><p:cSld><p:spTree><p:sp><p:nvSpPr><p:cNvPr id=\"2\" name=\"Title\"/><p:cNvSpPr/><p:nvPr><p:ph type=\"title\"/></p:nvPr></p:nvSpPr><p:spPr>{$box(457200, 274638, 8229600, 1143000)}</p:spPr></p:sp><p:sp><p:nvSpPr><p:cNvPr id=\"3\" name=\"Logo band\"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>{$box(0, 6400800, 9144000, 457200)}<a:prstGeom prst=\"rect\"/><a:solidFill><a:schemeClr val=\"accent1\"/></a:solidFill></p:spPr></p:sp></p:spTree></p:cSld><p:txStyles><p:titleStyle><a:lvl1pPr algn=\"ctr\"><a:defRPr sz=\"4400\"><a:solidFill><a:schemeClr val=\"tx1\"/></a:solidFill></a:defRPr></a:lvl1pPr></p:titleStyle></p:txStyles></p:sldMaster>");
    $archive->addFromString('ppt/slideLayouts/slideLayout1.xml', "<p:sldLayout $namespaces><p:cSld><p:spTree/></p:cSld></p:sldLayout>");
    $archive->addFromString('ppt/slideLayouts/_rels/slideLayout1.xml.rels', $relationships(['rId1' => ['slideMaster', '../slideMasters/slideMaster1.xml']]));
    $archive->addFromString('ppt/slides/slide1.xml', "<p:sld $namespaces show=\"0\"><p:cSld><p:spTree/></p:cSld></p:sld>");
    $archive->addFromString('ppt/slides/slide2.xml', "<p:sld $namespaces><p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val=\"FDF6E3\"/></a:solidFill></p:bgPr></p:bg><p:spTree>"
        .'<p:sp><p:nvSpPr><p:cNvPr id="2" name="Title"/><p:cNvSpPr/><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/><a:p><a:r><a:t>Quarterly review</a:t></a:r></a:p></p:txBody></p:sp>'
        ."<p:sp><p:nvSpPr><p:cNvPr id=\"3\" name=\"Text\"/><p:cNvSpPr txBox=\"1\"/><p:nvPr/></p:nvSpPr><p:spPr>{$box(457200, 1828800, 4572000, 914400)}<a:prstGeom prst=\"rect\"/><a:noFill/></p:spPr><p:txBody><a:bodyPr anchor=\"ctr\"/><a:p><a:pPr><a:buChar char=\"•\"/></a:pPr><a:r><a:rPr sz=\"1800\"><a:latin typeface=\"Georgia\"/></a:rPr><a:t>Sales </a:t></a:r><a:r><a:rPr sz=\"1800\" b=\"1\"><a:solidFill><a:srgbClr val=\"C00000\"/></a:solidFill><a:latin typeface=\"Georgia\"/></a:rPr><a:t>grew</a:t></a:r></a:p><a:p><a:r><a:rPr sz=\"1800\"><a:latin typeface=\"Georgia\"/></a:rPr><a:t>Costs fell</a:t></a:r></a:p></p:txBody></p:sp>"
        ."<p:sp><p:nvSpPr><p:cNvPr id=\"4\" name=\"Badge\"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>{$box(5486400, 1828800, 914400, 914400)}<a:prstGeom prst=\"ellipse\"/><a:solidFill><a:schemeClr val=\"accent1\"><a:lumMod val=\"50000\"/></a:schemeClr></a:solidFill><a:ln w=\"25400\"><a:solidFill><a:srgbClr val=\"000000\"/></a:solidFill></a:ln></p:spPr><p:txBody><a:bodyPr/><a:p><a:r><a:t>New</a:t></a:r></a:p></p:txBody></p:sp>"
        ."<p:pic><p:nvPicPr><p:cNvPr id=\"5\" name=\"Photo\"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed=\"rId2\"/><a:srcRect l=\"10000\" t=\"20000\" r=\"30000\"/></p:blipFill><p:spPr>{$box(6858000, 1828800, 1828800, 1371600)}</p:spPr></p:pic>"
        .'<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="6" name="Table"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr><p:xfrm><a:off x="457200" y="3657600"/><a:ext cx="4572000" cy="914400"/></p:xfrm><a:graphic><a:graphicData uri="x"><a:tbl><a:tblPr firstRow="1"/><a:tr><a:tc><a:txBody><a:p><a:r><a:t>Region</a:t></a:r></a:p></a:txBody></a:tc><a:tc><a:txBody><a:p><a:r><a:t>Sales</a:t></a:r></a:p></a:txBody></a:tc></a:tr><a:tr><a:tc><a:txBody><a:p><a:r><a:t>North</a:t></a:r></a:p></a:txBody></a:tc><a:tc><a:txBody><a:p><a:r><a:t>12</a:t></a:r></a:p></a:txBody></a:tc></a:tr></a:tbl></a:graphicData></a:graphic></p:graphicFrame>'
        // A group drawn at half its inner size.
        .'<p:grpSp><p:nvGrpSpPr><p:cNvPr id="7" name="Group"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="5486400" y="3657600"/><a:ext cx="914400" cy="914400"/><a:chOff x="0" y="0"/><a:chExt cx="1828800" cy="1828800"/></a:xfrm></p:grpSpPr>'
        ."<p:sp><p:nvSpPr><p:cNvPr id=\"8\" name=\"One\"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>{$box(0, 0, 914400, 914400)}<a:prstGeom prst=\"rect\"/><a:solidFill><a:srgbClr val=\"00AA00\"/></a:solidFill></p:spPr></p:sp>"
        ."<p:sp><p:nvSpPr><p:cNvPr id=\"9\" name=\"Two\"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>{$box(914400, 914400, 914400, 914400)}<a:prstGeom prst=\"star5\"/><a:solidFill><a:srgbClr val=\"FFAA00\"/></a:solidFill></p:spPr></p:sp>"
        .'</p:grpSp></p:spTree></p:cSld></p:sld>');
    $archive->addFromString('ppt/slides/_rels/slide2.xml.rels', $relationships([
        'rId1' => ['slideLayout', '../slideLayouts/slideLayout1.xml'],
        'rId2' => ['image', '../media/image1.png'],
    ]));
    $archive->addFromString('ppt/media/image1.png', file_get_contents($picture->getRealPath()));
    $archive->close();
}

beforeEach(function () {
    Storage::fake('local');
    Storage::fake('public');
    Storage::disk('local')->put('imports/deck.pptx', '');
    $this->document = Storage::disk('local')->path('imports/deck.pptx');
    writeEditablePptx($this->document);
});

it('reads slides as items that can be changed', function () {
    $presentation = Presentation::factory()->create();

    $read = (new ReadPowerPointSlides)->handle($this->document, $presentation);

    expect($read['aspect'])->toBe(AspectRatio::Standard)
        ->and($read['slides'])->toHaveCount(1);

    $slide = $read['slides'][0];
    $elements = collect($slide['elements'])->map(fn (array $element): array => collect($element)->except('id')->all());
    [$band, $title, $text, $badge, $photo, $table, $one, $two] = $elements->all();

    expect($slide['background'])->toBe(['color' => '#fdf6e3'])
        ->and($band)->toMatchArray(['type' => 'shape', 'shape' => 'rect', 'fill' => '#4472c4', 'x' => 0, 'y' => 896, 'width' => 1280, 'height' => 64, 'locked' => true])
        ->and($title)->toMatchArray([
            'type' => 'text', 'role' => 'heading', 'text' => 'Quarterly review',
            'x' => 64, 'y' => 38, 'width' => 1152, 'height' => 160,
            'align' => 'center', 'valign' => 'middle', 'color' => '#111111', 'font' => 'heading',
            // 44 points on a slide 960 pixels wide, made 1280 wide.
            'size' => 78,
        ])
        ->and($text)->toMatchArray([
            'type' => 'text', 'text' => "Sales grew\nCosts fell", 'list' => 'bullet',
            'font' => 'georgia', 'size' => 32, 'valign' => 'middle', 'color' => '#111111',
            'marks' => [['start' => 6, 'end' => 10, 'bold' => true, 'color' => '#c00000']],
        ])
        ->and($badge)->toMatchArray(['type' => 'shape', 'shape' => 'ellipse', 'fill' => '#203864', 'outline' => '#000000', 'outlineWidth' => 4, 'text' => 'New'])
        ->and($photo)->toMatchArray([
            'type' => 'image', 'x' => 960, 'y' => 256, 'width' => 256, 'height' => 192,
            'crop' => ['x' => 0.1, 'y' => 0.2, 'width' => 0.6, 'height' => 0.8],
        ])
        ->and($table)->toMatchArray(['type' => 'table', 'rows' => [['Region', 'Sales'], ['North', '12']], 'hasHeader' => true])
        ->and($one)->toMatchArray(['type' => 'shape', 'x' => 768, 'y' => 512, 'width' => 64, 'height' => 64, 'fill' => '#00aa00'])
        ->and($two)->toMatchArray(['shape' => 'star', 'x' => 832, 'y' => 576, 'width' => 64, 'height' => 64])
        ->and($one['group'])->toBe($two['group']);
    Storage::disk('public')->assertExists($photo['image']);
});

it('imports a PowerPoint file with editable slides', function () {
    $presentation = Presentation::factory()->create(['status' => PresentationStatus::Importing]);

    ImportPresentation::dispatchSync($presentation, 'imports/deck.pptx', true);

    $presentation->refresh();
    expect($presentation->status)->toBe(PresentationStatus::Ready)
        ->and($presentation->aspect)->toBe(AspectRatio::Standard)
        ->and($presentation->slides)->toHaveCount(1)
        ->and($presentation->slides[0]->kind)->toBe(SlideKind::Canvas)
        ->and($presentation->slides[0]->content['elements'])->toHaveCount(8);
    Storage::disk('local')->assertMissing('imports/deck.pptx');
});

it('asks for editable slides only for PowerPoint files', function (string $name, bool $editable) {
    Queue::fake();
    $file = $name === 'deck.pptx'
        ? new UploadedFile($this->document, 'deck.pptx', null, null, true)
        : UploadedFile::fake()->createWithContent($name, "%PDF-1.4\n%%EOF");

    $this->post(route('imports.store'), ['file' => $file, 'editable' => '1'])->assertRedirect(route('home'));

    Queue::assertPushed(ImportPresentation::class, fn (ImportPresentation $job): bool => $job->editable === $editable);
})->with([
    'PowerPoint' => ['deck.pptx', true],
    'PDF' => ['deck.pdf', false],
]);

it('explains a file without slides', function () {
    Storage::disk('local')->put('empty.pptx', 'not a zip');

    (new ReadPowerPointSlides)->handle(Storage::disk('local')->path('empty.pptx'), Presentation::factory()->create());
})->throws(DocumentConversionException::class);
