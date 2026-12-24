<div align="center">
    <img src="public/logo.svg" alt="Laraslides logo" width="112" height="112">
    <h1>Laraslides</h1>
</div>

Make presentations in your browser, show them on a big screen, and control them with your phone over Wi-Fi. There is no app to install on the phone and no account to create.

<p align="center">
    <img src="public/screenshots/present.webp" alt="A slide on the big screen, with the presenter's buttons at the bottom" width="70%">
    <img src="public/screenshots/remote.webp" alt="The phone remote, with the same slide, the speaker's notes and a large Next button" width="21.3%">
</p>

## What it does

- **Make slides** with text, more than 70 shapes, icons, pictures, tables, charts, videos and sound. Write slides in Markdown, with pictures, icons and tables. Start from a theme or a template. Slides can be wide, standard, square or portrait.
- **Show numbers at a glance** with bar, line, pie, doughnut, funnel and radar charts, key number cards, progress bars and rings, and icon charts.
- **Animate** items as they come in, go away or move, one click at a time, and move between slides with transitions.
- **Draw diagrams** like in draw.io: lines stay attached to the shapes they join and can show something travelling along them, one click at a time. Draw database tables and their relations, read them from SQL and write them back as SQL for MySQL, PostgreSQL or SQLite.
- **Bring your own slides** by uploading a PDF or PowerPoint file. PowerPoint slides can come in with editable text and shapes; otherwise each page becomes a picture that you can show, but not edit.
- **Present** in full screen on your computer, with a presenter view that shows your notes, the next slide and a timer.
- **Use your phone as the remote:** scan a code to change slides, scroll long slides, read your notes, see the time and point with a laser dot.
- **Ask the room:** people vote in polls and ask questions from their phones, and the results show on the screen as they come in.
- **Download** your slides as a PowerPoint file with real charts and tables, a PDF, pictures, or a video.

Your presentations are saved on your own computer.

## Screenshots

**Make your slides**

![The editor, with the list of slides on the left, the slide in the middle and its settings on the right](public/screenshots/editor.webp)

**Start from a theme or from example slides**

![The home page, with themes, example presentations and your own presentations](public/screenshots/home.webp)

**Draw diagrams whose lines stay attached to the shapes they join**

![A flow diagram in the editor, with a connector selected and its label, line, ends and flow settings on the right](public/screenshots/diagrams.webp)

**Draw database tables and their relations, or read them from SQL**

![Seven database tables joined by crow's foot lines, with the columns of the selected table on the right](public/screenshots/schema.webp)

**Ask the room: the audience votes and asks from their phones**

<p align="center">
    <img src="public/screenshots/poll.webp" alt="A poll on the big screen with its results as bars, a code to scan, and a question from the audience across the bottom" width="72%">
    <img src="public/screenshots/audience.webp" alt="The vote page on a phone, with the chosen answer, a box to ask a question and the questions from the room" width="24.8%">
</p>

## What you need

- PHP 8.5 with the `dom`, `sqlite3` and `zip` extensions
- [Composer](https://getcomposer.org)
- [Node.js](https://nodejs.org) 22.18 or newer, or 24.11 or newer

Only for uploading files:

- [Poppler](https://poppler.freedesktop.org) to read PDF and PowerPoint files (`brew install poppler` on a Mac)
- [LibreOffice](https://www.libreoffice.org) to read PowerPoint files as pictures. PowerPoint files with editable text need neither.

Only if you want them:

- [ffmpeg](https://ffmpeg.org) to download videos as MP4 (`brew install ffmpeg`). Without it, videos download as WebM.

Laraslides was made and tested on macOS.

## Install

Download the code and make your settings file:

```bash
git clone https://github.com/indiafirstlab/laraslides.git
cd laraslides
cp .env.example .env
```

Open `.env` and fill in these three lines. They protect the connection between the computer and the phone. Use any number for the first, and your own long random letters and numbers for the others:

```ini
REVERB_APP_ID=1001
REVERB_APP_KEY=
REVERB_APP_SECRET=
```

This command makes a random value. Run it twice, once for each:

```bash
php -r "echo bin2hex(random_bytes(16)), PHP_EOL;"
```

Then install everything:

```bash
composer setup
php artisan storage:link
```

## Start

```bash
composer dev
```

Open <http://localhost:8000> on the same computer. Press Ctrl+C in the terminal to stop.

## Connect your phone

1. Connect the phone to the same Wi-Fi as the computer.
2. On the computer, open a presentation and choose **Present**.
3. Scan the code with the phone's camera and tap the link.
4. Press **Start presentation** on the phone or the computer.

The first phone that opens the link becomes the remote. To use another one, choose **Use a different phone** on the computer.

## Polls and questions from the audience

1. Add a poll to a slide from the ribbon, with a question and its answers.
2. Present. A small code beside the poll lets people in the room open the vote page on their phones, on the same Wi-Fi. They need no app and no account.
3. They tap an answer, and the results grow on the screen as votes come in. Each phone has one vote, which it can change while the poll is on the screen.

On the same page, people can ask questions and vote for the ones they want answered too. Choose **Questions** on the presenter's bar to see them, show one on the screen, mark it answered or hide it.

Only the poll on the slide you are showing is open. Moving to another slide closes it.

### If the phone does not connect

- Turn off mobile data and VPN on the phone.
- If the computer's firewall asks, allow PHP to receive connections. The app uses ports 8000 and 8080.
- Guest and office Wi-Fi often stops devices from reaching each other. Turn on your phone's hotspot, connect the computer to it, and reload the page.

## Safety

While the app runs, other devices on your Wi-Fi can reach it. Only the computer it runs on can list, open or change presentations; a phone needs the code to use the remote, and the audience code only lets it vote and ask questions. The connection is not encrypted, so use a network you trust, and do not put the app on the public internet.

If you find a security problem, please report it privately. [SECURITY.md](SECURITY.md) explains how.

## Example presentations

Four example presentations show what Laraslides can do and how it is built: a tour of the features, the architecture, the database schema and a guide for developers. Their speaker notes say where each part lives in the code. Add them to your presentations with:

```bash
php artisan db:seed --class=ExamplePresentationsSeeder
```

Running it again replaces the examples and leaves your own presentations alone. The same presentations are in [examples/](examples/) as PowerPoint files, and attached to each [release](https://github.com/indiafirstlab/laraslides/releases).

## Work on the code

Laraslides is built with Laravel, Inertia, React, Tailwind CSS and Laravel Reverb.

```bash
composer test         # code style, static analysis and tests
npm run check         # formatting and linting of the front end
npm run types:check   # TypeScript
```

The "Source code" links in the app use the address after `VITE_SOURCE_URL=` in `.env`. If you share your own version, put your address there and restart the app.

## Contributing

Help is welcome. [CONTRIBUTING.md](CONTRIBUTING.md) explains how to report a problem or change the code.

## Licence

Laraslides is open source under the [MIT licence](LICENSE).
