<?php

namespace Database\Seeders;

use App\Enums\AspectRatio;
use App\Enums\PresentationStatus;
use App\Enums\SlideKind;
use App\Enums\Theme;
use App\Models\Presentation;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Example presentations that show developers what Laraslides can do and how
 * it is built. The speaker notes of each slide say where the code lives.
 *
 * Running it again replaces the examples it made before.
 */
class ExamplePresentationsSeeder extends Seeder
{
    public const string PREFIX = 'Example · ';

    /** The height of a database table's header and of each row, in pixels. */
    private const int DB_HEADER = 52;

    private const int DB_ROW = 40;

    /**
     * Seed the example presentations.
     */
    public function run(): void
    {
        DB::transaction(function (): void {
            Presentation::query()->where('title', 'like', self::PREFIX.'%')->each(
                fn (Presentation $presentation) => $presentation->delete(),
            );

            $this->featureTour();
            $this->architecture();
            $this->databaseSchema();
            $this->developerGuide();
        });
    }

    private function featureTour(): void
    {
        $this->presentation('Feature tour', Theme::Daylight, [
            $this->layoutSlide('title', 'Laraslides feature tour', 'Every kind of slide and item, one per slide. Open the speaker notes to see where each lives in the code.',
                notes: 'Slides are stored as JSON in the slides table (column content). The types are in resources/js/types/slides.ts.'),
            $this->layoutSlide('bullets', 'Four kinds of slides', implode("\n", [
                'Layout slides: a heading and text in a ready-made arrangement',
                'Free slides: any items, placed anywhere (a canvas)',
                'Markdown slides: text written in Markdown, with tables and icons',
                'Page slides: one page of an imported PDF',
            ]), notes: 'SlideKind enum: app/Enums/SlideKind.php. The editor turns layout slides into free slides (toEditable in resources/js/lib/layouts.ts).'),
            $this->markdownSlide(<<<'MD'
                # Markdown slides

                Write **bold**, *italic* and `code`, lists and tables. Icons go between colons: :Rocket: :Server: :Check:

                | Feature | Where |
                | --- | --- |
                | Parser | `lib/markdown.tsx` |
                | Export | `lib/export-pptx.ts` |
                | Styles | `css/app.css` |
                MD, notes: 'The Markdown parser and renderer are in resources/js/lib/markdown.tsx. In PowerPoint, Markdown tables become real tables.'),
            $this->canvasSlide([
                $this->heading('Charts'),
                $this->item('chart', 60, 150, 640, 500, [
                    'chart' => ['type' => 'bar', 'labels' => ['Q1', 'Q2', 'Q3', 'Q4'], 'series' => [
                        ['name' => 'Decks', 'values' => [12, 19, 27, 41]],
                        ['name' => 'Slides', 'values' => [8, 15, 22, 30]],
                    ]],
                    'animation' => 'rise', 'step' => 1,
                ]),
                $this->item('chart', 760, 170, 460, 460, [
                    'chart' => ['type' => 'doughnut', 'labels' => ['Free', 'Layout', 'Markdown'], 'series' => [
                        ['name' => 'Slides', 'values' => [58, 27, 15]],
                    ]],
                    'animation' => 'zoom', 'step' => 2,
                ]),
            ], notes: 'Charts are drawn by resources/js/components/slide-chart.tsx without a chart library. Bar, line, pie, doughnut and radar export as native PowerPoint charts; funnels export as pictures.'),
            $this->canvasSlide([
                $this->heading('Numbers at a glance'),
                $this->item('kpi', 60, 160, 340, 220, ['size' => 28, 'kpi' => ['value' => '128', 'label' => 'Icons', 'change' => '+102 this month', 'trend' => 'up']]),
                $this->item('kpi', 470, 160, 340, 220, ['size' => 28, 'kpi' => ['value' => '71', 'label' => 'Shapes', 'change' => 'as in draw.io', 'trend' => 'up']]),
                $this->item('progress', 880, 140, 260, 260, ['progress' => ['value' => 86, 'style' => 'ring', 'label' => 'Tested']]),
                $this->item('progress', 60, 450, 560, 90, ['size' => 28, 'progress' => ['value' => 65, 'style' => 'bar', 'label' => 'Done']]),
                $this->item('pictogram', 660, 440, 560, 200, ['pictogram' => ['icon' => 'Person', 'total' => 10, 'filled' => 7, 'label' => 'people present from a phone']]),
            ], notes: 'Key numbers, progress and icon charts: KpiContent, ProgressContent and PictogramContent in resources/js/components/slide-element.tsx. Their settings are in components/editor/data-panels.tsx.'),
            $this->canvasSlide([
                $this->heading('Animations, step by step'),
                $this->shape('rounded', 60, 200, 260, 140, 'Comes in', ['animation' => 'rise', 'step' => 1]),
                $this->shape('ellipse', 400, 190, 160, 160, 'Then this', ['animation' => 'pop', 'step' => 2]),
                $this->shape('hexagon', 640, 200, 240, 140, 'Moves', [
                    'animation' => 'fly-left', 'step' => 3,
                    'motion' => ['path' => 'arc', 'x' => 280, 'y' => 220, 'step' => 4],
                ]),
                $this->shape('star', 960, 180, 200, 200, 'Goes', ['fill' => '#f5a623', 'exit' => ['name' => 'spin', 'step' => 5]]),
                $this->text(60, 600, 1160, 60, 'Press Next while presenting. Each item has a step; With previous and After previous run together.', ['size' => 26]),
            ], transition: 'push', notes: 'The timeline is built in resources/js/lib/animation.ts (slideEffects, slideTimeline, itemState). Entrance keyframes are build-* in resources/css/app.css.'),
            $this->canvasSlide([
                $this->heading('Diagrams that move'),
                $this->shape('pill', 110, 400, 220, 110, 'Phone', ['id' => 'phone']),
                $this->shape('process', 100, 150, 240, 110, 'Laravel', ['id' => 'app']),
                $this->shape('cylinder', 940, 125, 200, 160, 'Database', ['id' => 'db']),
                $this->connector('phone', 'app', ['label' => 'POST /votes', 'send' => ['step' => 1, 'label' => 'vote']]),
                $this->connector('app', 'db', ['flow' => 'dashes', 'send' => ['step' => 2, 'start' => 'after', 'label' => 'INSERT']]),
                $this->text(60, 590, 1160, 80, 'Connectors stick to items. Select a shape and drag its blue arrow to another. Something can travel along a line on each click.', ['size' => 26]),
            ], notes: 'Connectors: resources/js/lib/connectors.ts (routing, crow’s feet) and components/diagram-items.tsx (drawing, the travelling dot). Dragging them: components/editor/canvas-stage.tsx.'),
            $this->canvasSlide([
                $this->heading('Tables and polls'),
                $this->item('table', 60, 160, 560, 300, ['size' => 24, 'hasHeader' => true, 'rows' => [
                    ['Item', 'Exports as'],
                    ['Text, shapes', 'PowerPoint shapes'],
                    ['Charts', 'PowerPoint charts'],
                    ['Diagrams', 'Pictures'],
                ]]),
                $this->item('poll', 680, 150, 540, 440, ['size' => 26, 'poll' => [
                    'question' => 'Which part should we read first?',
                    'options' => ['Slides', 'Live presenting', 'Exports'],
                ]]),
            ], notes: 'Polls collect votes from phones that scan the audience QR code while presenting: AudienceController and the poll_votes table.'),
            $this->canvasSlide([
                $this->heading('Polls and questions, live'),
                $this->item('poll', 60, 140, 640, 500, ['size' => 26, 'poll' => [
                    'question' => 'How do you present today?',
                    'options' => ['PowerPoint', 'Google Slides', 'Keynote', 'Laraslides'],
                ]]),
                ...$this->iconStep('QR code', 170, 'Scan the code', 'Phones on the same Wi-Fi open the vote page. No app, no account.', 1),
                ...$this->iconStep('Check', 330, 'Tap an answer', 'Results grow on the screen as votes come in. A tap again changes the vote.', 2),
                ...$this->iconStep('Chat', 490, 'Ask a question', 'Others vote it up. The presenter picks one and shows it on the screen.', 3),
            ], notes: implode("\n", [
                'Try it: press Present, scan the small code beside the poll with a phone, and vote.',
                'Only the poll on the slide being shown is open; moving on closes it. Each phone counts once and can change its answer.',
                'Questions: the Questions button on the presenter bar lists them, with Show on screen, Answered and Hide.',
                'Code: AudienceController (votes, questions), LiveSession::pollResults, events/AudienceChanged over Reverb, pages/live/audience.tsx.',
            ])),
            $this->layoutSlide('quote', 'Make it once, show it anywhere.', 'Present, print, or export to PowerPoint, PDF, PNG and video',
                notes: 'Exports: resources/js/lib/export-pptx.ts, render-slide.tsx (PNG and PDF) and export-video.ts.'),
        ]);
    }

    private function architecture(): void
    {
        $this->presentation('Architecture', Theme::Ocean, [
            $this->layoutSlide('title', 'How Laraslides is built', 'Laravel 13 · Inertia 3 · React 19 · Reverb',
                notes: 'Press Next on the diagram slides: requests travel along the lines.'),
            $this->canvasSlide([
                $this->heading('Opening a deck'),
                $this->shape('rounded', 40, 170, 220, 120, "Browser\nReact + Inertia", ['id' => 'browser']),
                $this->shape('process', 340, 170, 220, 120, "routes/web.php\nEnsureThisComputer", ['id' => 'routes', 'size' => 19]),
                $this->shape('process', 640, 170, 240, 120, "PresentationController\n@edit", ['id' => 'controller', 'size' => 19]),
                $this->shape('cylinder', 1000, 145, 220, 170, "Database\nslides as JSON", ['id' => 'db', 'size' => 26]),
                $this->shape('document', 640, 450, 240, 140, "pages/presentations/\nedit.tsx", ['id' => 'page', 'size' => 21]),
                $this->connector('browser', 'routes', ['send' => ['step' => 1, 'label' => 'GET /presentations/5/edit']]),
                $this->connector('routes', 'controller', ['send' => ['step' => 2, 'start' => 'after']]),
                $this->connector('controller', 'db', ['send' => ['step' => 3, 'start' => 'after', 'label' => 'slides']]),
                $this->connector('controller', 'page', ['label' => 'Inertia::render', 'send' => ['step' => 4, 'label' => 'props']]),
                $this->connector('page', 'browser', ['send' => ['step' => 5, 'start' => 'after', 'label' => 'React page']]),
            ], notes: implode("\n", [
                'Click 1: the request goes through the route and the controller, which loads the slides.',
                'Click 2: Inertia::render sends them as props to the React page, which the browser shows.',
                'Editor and moderation routes only answer this computer (app/Http/Middleware/EnsureThisComputer.php). Phones only reach /remote and /join.',
            ])),
            $this->canvasSlide([
                $this->heading('Presenting live'),
                $this->shape('rounded', 40, 300, 240, 120, "Big screen\nlive/screen.tsx", ['id' => 'screen', 'size' => 26]),
                $this->shape('cloud', 510, 270, 260, 180, "Reverb\nWebSockets", ['id' => 'reverb', 'size' => 26]),
                $this->shape('rounded', 990, 140, 250, 120, "Phone remote\nlive/remote.tsx", ['id' => 'remote', 'size' => 26]),
                $this->shape('rounded', 990, 500, 250, 120, "Audience phones\n/join/{token}", ['id' => 'audience', 'size' => 26]),
                $this->shape('process', 510, 540, 260, 100, 'AudienceController', ['id' => 'audience-controller', 'size' => 24]),
                $this->shape('rounded', 40, 540, 240, 100, "Presenter view\nlive/presenter.tsx", ['id' => 'presenter', 'size' => 24]),
                $this->connector('remote', 'reverb', ['flow' => 'dashes', 'label' => 'whisper', 'send' => ['step' => 1, 'label' => 'next']]),
                $this->connector('reverb', 'screen', ['flow' => 'dashes', 'send' => ['step' => 2, 'start' => 'after', 'label' => 'next']]),
                $this->connector('audience', 'audience-controller', ['send' => ['step' => 3, 'label' => 'vote']]),
                $this->connector('audience-controller', 'reverb', ['label' => 'AudienceChanged', 'send' => ['step' => 4, 'start' => 'after']]),
                $this->connector('screen', 'presenter', ['dashed' => true, 'startMark' => 'arrow', 'label' => 'BroadcastChannel']),
            ], notes: implode("\n", [
                'The phone and the big screen talk through whispers on the private channel live.{token} (hooks/use-live-channel.ts).',
                'Votes and questions go to AudienceController, which broadcasts AudienceChanged on audience.{audience_token}; screens then reload only the props they need.',
                'The presenter window talks to the big screen with a BroadcastChannel, because both run on this computer.',
            ])),
            $this->markdownSlide(<<<'MD'
                # Where things are

                ```
                app/
                  Actions/        ReadPowerPointSlides, SyncSlides, ConvertVideoToMp4
                  Http/           controllers, requests, EnsureThisComputer
                  Models/         Presentation, Slide, Diagram, LiveSession
                resources/js/
                  pages/          one React page per Inertia::render
                  components/     slide-element, editor/ribbon, editor/canvas-stage
                  lib/            animation, connectors, shapes, export-pptx
                  types/slides.ts the shape of every slide and item
                ```
                MD, notes: 'Routes for the frontend are generated by Wayfinder: php artisan wayfinder:generate writes resources/js/routes and resources/js/actions.'),
            $this->canvasSlide([
                $this->heading('Exports'),
                $this->shape('cylinder', 40, 280, 200, 160, "Deck\nJSON", ['id' => 'deck']),
                $this->shape('process', 330, 150, 260, 120, "render-slide.tsx\nSVG to canvas", ['id' => 'render', 'size' => 24]),
                $this->shape('process', 330, 470, 260, 120, "export-pptx.ts\npptxgenjs", ['id' => 'pptx', 'size' => 24]),
                $this->shape('multi-document', 690, 60, 240, 140, 'PNG · PDF · ZIP', ['id' => 'pictures', 'size' => 24]),
                $this->shape('process', 690, 270, 240, 120, "export-video.ts\nMediaRecorder", ['id' => 'video', 'size' => 24]),
                $this->shape('decision', 1010, 245, 230, 170, "ffmpeg\ninstalled?", ['id' => 'ffmpeg', 'size' => 24]),
                $this->shape('document', 690, 480, 240, 120, '.pptx', ['id' => 'file']),
                $this->connector('deck', 'render'),
                $this->connector('deck', 'pptx'),
                $this->connector('render', 'pictures'),
                $this->connector('render', 'video'),
                $this->connector('video', 'ffmpeg', ['label' => 'WebM']),
                $this->connector('pptx', 'file'),
            ], notes: 'All exports run in the browser, except turning WebM into MP4, which app/Actions/ConvertVideoToMp4.php does with ffmpeg when it is installed.'),
            $this->markdownSlide(<<<'MD'
                # One item, as stored

                ```
                {
                  "id": "web",
                  "type": "shape",
                  "shape": "rounded",
                  "x": 40, "y": 170, "width": 220, "height": 120,
                  "text": "Browser",
                  "animation": "rise", "step": 1
                }
                ```

                Every item has `x`, `y`, `width` and `height` on a slide 1280 pixels wide.
                MD, notes: 'CanvasElement in resources/js/types/slides.ts lists every field. The server checks only the shape of the request (UpdatePresentationRequest); SyncSlides stores the slides.'),
        ]);
    }

    private function databaseSchema(): void
    {
        $tables = [
            'presentations' => [['id', 'integer', 'pk'], ['title', 'varchar(200)'], ['theme', 'varchar'], ['aspect', 'varchar'], ['status', 'varchar'], ['import_error', 'text', 'null']],
            'slides' => [['id', 'uuid', 'pk'], ['presentation_id', 'integer', 'fk'], ['position', 'integer'], ['kind', 'varchar'], ['content', 'json'], ['notes', 'text', 'null']],
            'diagrams' => [['id', 'integer', 'pk'], ['presentation_id', 'integer', 'fk'], ['title', 'varchar(200)'], ['width', 'integer'], ['height', 'integer'], ['elements', 'json']],
            'live_sessions' => [['id', 'integer', 'pk'], ['presentation_id', 'integer', 'fk', 'unique'], ['token', 'varchar'], ['device_id', 'varchar', 'null'], ['audience_token', 'varchar', 'null'], ['active_poll', 'varchar', 'null']],
            'poll_votes' => [['id', 'integer', 'pk'], ['live_session_id', 'integer', 'fk'], ['element_id', 'varchar(64)'], ['option', 'tinyint'], ['voter', 'uuid']],
            'audience_questions' => [['id', 'integer', 'pk'], ['live_session_id', 'integer', 'fk'], ['voter', 'uuid'], ['body', 'varchar(280)'], ['is_answered', 'boolean'], ['is_hidden', 'boolean']],
            'audience_question_votes' => [['id', 'integer', 'pk'], ['audience_question_id', 'integer', 'fk'], ['voter', 'uuid']],
        ];
        $relations = [
            ['slides', 'presentation_id', 'presentations'],
            ['diagrams', 'presentation_id', 'presentations'],
            ['live_sessions', 'presentation_id', 'presentations', 'one'],
            ['poll_votes', 'live_session_id', 'live_sessions'],
            ['audience_questions', 'live_session_id', 'live_sessions'],
            ['audience_question_votes', 'audience_question_id', 'audience_questions'],
        ];
        $onSlide = [
            'presentations' => [40, 250], 'slides' => [360, 110], 'diagrams' => [360, 420],
            'live_sessions' => [680, 250], 'poll_votes' => [1000, 90], 'audience_questions' => [1000, 310],
            'audience_question_votes' => [1000, 560],
        ];
        $timestamps = [['created_at', 'timestamp', 'null'], ['updated_at', 'timestamp', 'null']];
        $inDiagram = [
            'presentations' => [80, 320], 'slides' => [560, 60], 'diagrams' => [560, 560],
            'live_sessions' => [1040, 320], 'poll_votes' => [1520, 40], 'audience_questions' => [1520, 420],
            'audience_question_votes' => [1520, 860],
        ];

        $schema = fn (array $places, float $scale, int $width, bool $withTimestamps): array => [
            ...array_map(fn (array $relation): array => $this->relation(...$relation), $relations),
            ...array_map(
                fn (string $name): array => $this->dbTable(
                    $name,
                    $withTimestamps ? [...$tables[$name], ...$timestamps] : $tables[$name],
                    $places[$name][0],
                    $places[$name][1],
                    $width,
                    $scale,
                ),
                array_keys($tables),
            ),
        ];

        $presentation = $this->presentation('Database schema', Theme::Night, [
            $this->layoutSlide('title', 'The tables behind Laraslides', 'Drawn with database tables and relations, like drawsql.app',
                notes: 'Every table and line here can be changed. Select a table to edit its columns; drag the dot beside a column to relate it to another table.'),
            $this->canvasSlide([
                $this->heading('Seven tables', 24),
                ...$schema($onSlide, 0.62, 250, false),
            ], notes: implode("\n", [
                'A presentation has many slides and diagrams, and at most one live session.',
                'Slides keep their content as JSON, so a new item type needs no migration.',
                'Diagram → Tables as SQL turns this drawing into CREATE TABLE statements.',
            ])),
            $this->markdownSlide(<<<'MD'
                # From SQL and back

                **Draw tables from SQL** reads statements like this:

                ```
                create table slides (
                    id uuid primary key,
                    presentation_id integer references presentations (id),
                    content json not null
                );
                ```

                **Tables as SQL** writes MySQL, PostgreSQL or SQLite.
                MD, notes: 'The SQL reader and writer are in resources/js/lib/sql-schema.ts (parseSql, schemaItems, schemaSql).'),
        ]);

        $diagram = $presentation->diagrams()->create([
            'title' => 'Full schema with timestamps',
            'width' => 1920,
            'height' => 1200,
            'elements' => $schema($inDiagram, 1, 320, true),
        ]);

        $this->addSlides($presentation, [
            $this->canvasSlide([
                $this->heading('A big diagram, placed on a slide', 24),
                $this->item('diagram', 120, 110, 1040, 590, ['diagram' => $diagram->snapshot()]),
            ], notes: 'This is a copy of a big diagram (Diagram → Big diagrams). Saving the diagram updates every slide that shows it (app/Actions/UpdateDiagramCopies.php). Break apart turns it into items of the slide.'),
        ]);
    }

    private function developerGuide(): void
    {
        $this->presentation('Developer guide', Theme::Terminal, [
            $this->layoutSlide('title', 'Working on Laraslides', 'Run it, change it, test it',
                notes: 'Read AGENTS.md and .ai/rules before changing code: they hold the conventions.'),
            $this->markdownSlide(<<<'MD'
                # Run it locally

                ```
                composer install && npm install
                cp .env.example .env && php artisan key:generate
                php artisan migrate --seed
                composer run dev
                ```

                - The seeder makes these example decks
                - `FFMPEG_BINARY` turns on MP4 video
                MD, notes: 'php artisan db:seed --class=ExamplePresentationsSeeder makes the examples again.'),
            $this->canvasSlide([
                $this->heading('How an edit is saved'),
                ...$this->chain([
                    ['drag', 'canvas-stage.tsx', 'onChange'],
                    ['replace', 'edit.tsx', 'replaceElements'],
                    ['route', 'connectors.ts', 'routeConnectors'],
                    ['history', 'use-history.ts', 'undo and redo'],
                    ['autosave', 'use-autosave.ts', 'after 700 ms'],
                    ['put', 'PUT /presentations/{id}', 'useHttp'],
                    ['sync', 'SyncSlides', 'app/Actions'],
                    ['store', 'slides table', 'content JSON'],
                ]),
            ], notes: 'Every change to items goes through changeElements in pages/presentations/edit.tsx, which also draws connectors again. Press Next to follow one drag to the database.'),
            $this->markdownSlide(<<<'MD'
                # Add a new kind of item

                | Step | File |
                | --- | --- |
                | Type and data | `types/slides.ts` |
                | Name | `lib/slides.ts` |
                | Draw | `slide-element.tsx` |
                | Add button | `editor/ribbon.tsx` |
                | Settings | `editor/element-panel.tsx` |
                | PowerPoint | `lib/export-pptx.ts` |
                MD, notes: 'No migration is needed: items live in the slide JSON. Look at the poll or the database table for a complete example.'),
            $this->markdownSlide(<<<'MD'
                # Add a shape

                | Step | Where |
                | --- | --- |
                | Name | `ShapeName`, types/slides.ts |
                | List | `shapes`, lib/shapes.ts |
                | Outline | `shapePath` |
                | Inner lines | `shapeDetails` |
                | Import | `ReadPowerPointSlides` |
                MD, notes: 'Shapes without a PowerPoint equivalent get an empty office name and export as pictures. ReadPowerPointSlides::SHAPES maps PowerPoint names back to ours.'),
            $this->markdownSlide(<<<'MD'
                # Add an entrance

                1. Name it in `AnimationName` (types/slides.ts)
                2. List it in `entrances` (lib/animation.ts)
                3. Write `@keyframes build-name` (css/app.css)
                MD, notes: 'Exits and motion paths work the same way: ExitName with exits, MotionPathName with motionPaths.'),
            $this->markdownSlide(<<<'MD'
                # Before you push

                | Check | Command |
                | --- | --- |
                | Tests | `php artisan test --compact` |
                | PHP style | `vendor/bin/pint --dirty` |
                | Types | `npx tsc --noEmit` |
                | Lint | `npm run check` |
                | Build | `npm run build` |
                | Routes | `php artisan wayfinder:generate` |
                MD, notes: 'Tests use Pest and factories (tests/Feature). Exports run in the browser, so check them there.'),
        ]);
    }

    /**
     * Boxes in two rows, joined in order, with something sent along on a click.
     *
     * @param  list<array{0: string, 1: string, 2: string}>  $steps
     * @return list<array<string, mixed>>
     */
    private function chain(array $steps): array
    {
        $items = [];
        $perRow = (int) ceil(count($steps) / 2);

        foreach ($steps as $index => [$id, $title, $detail]) {
            $row = intdiv($index, $perRow);
            $column = $row === 0 ? $index % $perRow : $perRow - 1 - $index % $perRow;
            $items[] = $this->shape($row === 1 && $index === count($steps) - 1 ? 'cylinder' : 'rounded', 40 + $column * 305, 160 + $row * 280, 280, 130, "$title\n$detail", ['id' => $id, 'size' => 18]);
        }

        foreach (array_slice($steps, 1) as $index => [$id]) {
            $items[] = $this->connector($steps[$index][0], $id, ['send' => ['step' => $index + 1, 'start' => $index === 0 ? 'click' : 'after', 'duration' => 700]]);
        }

        return $items;
    }

    /**
     * An icon with a short title and a line of text beside it, coming in on a click.
     *
     * @return list<array<string, mixed>>
     */
    private function iconStep(string $icon, int $y, string $title, string $text, int $step): array
    {
        $group = (string) Str::uuid();

        return [
            $this->item('icon', 760, $y, 100, 100, ['icon' => $icon, 'color' => 'accent', 'group' => $group, 'animation' => 'rise', 'step' => $step]),
            $this->text(890, $y - 4, 340, 44, $title, ['size' => 30, 'bold' => true, 'group' => $group, 'animation' => 'rise', 'step' => $step, 'timing' => ['start' => 'with']]),
            $this->text(890, $y + 42, 340, 80, $text, ['size' => 22, 'group' => $group, 'animation' => 'rise', 'step' => $step, 'timing' => ['start' => 'with']]),
        ];
    }

    /**
     * @param  list<array<string, mixed>>  $slides
     */
    private function presentation(string $title, Theme $theme, array $slides): Presentation
    {
        $presentation = Presentation::query()->create([
            'title' => self::PREFIX.$title,
            'theme' => $theme,
            'aspect' => AspectRatio::Wide,
            'status' => PresentationStatus::Ready,
        ]);

        $this->addSlides($presentation, $slides);

        return $presentation;
    }

    /**
     * @param  list<array<string, mixed>>  $slides
     */
    private function addSlides(Presentation $presentation, array $slides): void
    {
        $position = $presentation->slides()->count();

        foreach ($slides as $slide) {
            $presentation->slides()->create([...$slide, 'id' => (string) Str::uuid(), 'position' => $position++]);
        }
    }

    /**
     * @return array<string, mixed>
     */
    private function layoutSlide(string $layout, string $heading, string $body, string $notes = ''): array
    {
        return [
            'kind' => SlideKind::Layout,
            'content' => ['layout' => $layout, 'heading' => $heading, 'body' => $body],
            'notes' => $notes,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function markdownSlide(string $markdown, string $notes = ''): array
    {
        return ['kind' => SlideKind::Markdown, 'content' => ['markdown' => $markdown], 'notes' => $notes];
    }

    /**
     * @param  list<array<string, mixed>>  $elements
     * @return array<string, mixed>
     */
    private function canvasSlide(array $elements, string $notes = '', ?string $transition = null): array
    {
        return [
            'kind' => SlideKind::Canvas,
            'content' => array_filter(['elements' => $elements, 'transition' => $transition]),
            'notes' => $notes,
        ];
    }

    /**
     * @param  array<string, mixed>  $extra
     * @return array<string, mixed>
     */
    private function item(string $type, int $x, int $y, int $width, int $height, array $extra = []): array
    {
        return [
            'id' => (string) Str::uuid(),
            'type' => $type,
            'x' => $x,
            'y' => $y,
            'width' => $width,
            'height' => $height,
            ...$extra,
        ];
    }

    /**
     * @param  array<string, mixed>  $extra
     * @return array<string, mixed>
     */
    private function text(int $x, int $y, int $width, int $height, string $text, array $extra = []): array
    {
        return $this->item('text', $x, $y, $width, $height, ['text' => $text, ...$extra]);
    }

    /**
     * @return array<string, mixed>
     */
    private function heading(string $text, int $y = 40): array
    {
        return $this->text(60, $y, 1160, 70, $text, ['size' => 48, 'bold' => true, 'font' => 'heading']);
    }

    /**
     * @param  array<string, mixed>  $extra
     * @return array<string, mixed>
     */
    private function shape(string $shape, int $x, int $y, int $width, int $height, string $text, array $extra = []): array
    {
        return $this->item('shape', $x, $y, $width, $height, [
            'shape' => $shape,
            'text' => $text,
            'fill' => 'accent',
            'color' => 'background',
            'size' => 28,
            'align' => 'center',
            'valign' => 'middle',
            ...$extra,
        ]);
    }

    /**
     * A line between two items. The editor draws its route when it is shown.
     *
     * @param  array<string, mixed>  $look
     * @return array<string, mixed>
     */
    private function connector(string $from, string $to, array $look = [], ?string $fromColumn = null, ?string $toColumn = null): array
    {
        $send = $look['send'] ?? null;
        $width = $look['outlineWidth'] ?? 3;
        unset($look['send'], $look['outlineWidth']);

        return $this->item('connector', 0, 0, 1, 1, array_filter([
            'color' => 'ink',
            'outlineWidth' => $width,
            'send' => $send,
            'connector' => [
                'from' => array_filter(['id' => $from, 'column' => $fromColumn, 'x' => 0, 'y' => 0], fn ($value) => $value !== null),
                'to' => array_filter(['id' => $to, 'column' => $toColumn, 'x' => 0, 'y' => 0], fn ($value) => $value !== null),
                'route' => 'elbow',
                'startMark' => 'none',
                'endMark' => 'arrow',
                'points' => [],
                ...$look,
            ],
        ], fn ($value) => $value !== null));
    }

    /**
     * @param  list<array<int, string>>  $columns  Name, type, then any of pk, fk, null and unique.
     * @return array<string, mixed>
     */
    private function dbTable(string $name, array $columns, int $x, int $y, int $width, float $scale): array
    {
        return [
            'id' => "table-$name",
            'type' => 'db-table',
            'x' => $x,
            'y' => $y,
            'width' => $width,
            'height' => (int) round((self::DB_HEADER + count($columns) * self::DB_ROW) * $scale),
            'color' => 'accent',
            'dbTable' => [
                'name' => $name,
                'columns' => array_map(fn (array $column): array => array_filter([
                    'id' => "$name.$column[0]",
                    'name' => $column[0],
                    'type' => $column[1],
                    'primary' => in_array('pk', $column, true) ?: null,
                    'foreign' => in_array('fk', $column, true) ?: null,
                    'nullable' => in_array('null', $column, true) ?: null,
                    'unique' => in_array('unique', $column, true) ?: null,
                ], fn ($value) => $value !== null), $columns),
            ],
        ];
    }

    /**
     * A foreign key from a column to the id of another table, in crow's feet.
     *
     * @return array<string, mixed>
     */
    private function relation(string $table, string $column, string $references, string $kind = 'many'): array
    {
        return $this->connector("table-$table", "table-$references", [
            'startMark' => $kind === 'one' ? 'zero-or-one' : 'zero-or-many',
            'endMark' => 'one-only',
            'outlineWidth' => 2,
        ], "$table.$column", "$references.id");
    }
}
