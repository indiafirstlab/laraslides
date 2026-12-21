<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Authentication
    |--------------------------------------------------------------------------
    |
    | Nobody signs in to this application. Phones are recognized by their
    | browser session; see AppServiceProvider::configureDevices().
    |
    */

    'defaults' => [
        'guard' => 'device',
    ],

    'guards' => [
        'device' => [
            'driver' => 'device',
        ],
    ],

];
