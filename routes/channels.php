<?php

use App\Http\Middleware\EnsureThisComputer;
use App\Models\LiveSession;
use Illuminate\Auth\GenericUser;
use Illuminate\Support\Facades\Broadcast;

Broadcast::channel('live.{token}', function (GenericUser $device, string $token): bool {
    $session = LiveSession::query()->firstWhere('token', $token);

    return $session !== null
        && (EnsureThisComputer::isThisComputer(request()) || $session->isControlledBy($device->getAuthIdentifier()));
}, ['guards' => ['device']]);
