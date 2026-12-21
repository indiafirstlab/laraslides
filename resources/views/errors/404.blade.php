@include('errors.layout', [
    'title' => request()->is('remote/*') ? 'This code no longer works' : 'Page not found',
    'message' => request()->is('remote/*')
        ? 'A new code was made on the computer. Scan the code that it shows now.'
        : 'The page may have been deleted. Go back to your presentations and try from there.',
    'link' => request()->is('remote/*') ? null : route('home'),
    'label' => 'All presentations',
])
