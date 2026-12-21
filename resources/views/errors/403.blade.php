@include('errors.layout', [
    'title' => request()->routeIs('remote.show') ? 'Another phone is the remote' : 'You cannot open this page here',
    'message' => $exception->getMessage() ?: 'Open this page on the computer that runs the app.',
    'link' => url()->current(),
    'label' => 'Try again',
])
