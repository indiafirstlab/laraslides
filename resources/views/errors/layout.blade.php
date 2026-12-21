<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
        <title>{{ $title }} - {{ config('app.name') }}</title>
        <link rel="icon" href="/favicon.svg" type="image/svg+xml">
        @fonts
        @vite('resources/css/app.css')
    </head>
    <body class="flex min-h-dvh flex-col bg-room font-sans text-white antialiased">
        <header class="border-b border-white/15 px-5 py-4 font-display text-xl font-bold">{{ config('app.name') }}</header>
        <main class="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center gap-4 px-5 py-10">
            <h1 class="font-display text-3xl font-bold">{{ $title }}</h1>
            <p class="text-lg text-pretty text-white/85">{{ $message }}</p>
            @isset($link)
                <a href="{{ $link }}" class="mt-2 inline-flex min-h-12 items-center justify-center rounded-lg bg-lamp px-5 text-lg font-medium text-room focus-visible:outline-2 focus-visible:outline-offset-4">{{ $label }}</a>
            @endisset
        </main>
        <footer class="border-t border-white/15 px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-sm text-white/80">{{ config('app.name') }} is open source.</footer>
    </body>
</html>
