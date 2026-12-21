<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * The app is reachable by everyone on the Wi-Fi so that phones can connect.
 * Only the computer it runs on may see or change the presentations.
 */
class EnsureThisComputer
{
    /**
     * Handle an incoming request.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        abort_unless(self::isThisComputer($request), 403, 'Open this page on the computer that runs the app.');

        return $next($request);
    }

    public static function isThisComputer(Request $request): bool
    {
        return in_array($request->ip(), ['127.0.0.1', '::1'], true);
    }
}
