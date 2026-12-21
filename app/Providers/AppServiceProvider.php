<?php

namespace App\Providers;

use App\Http\Controllers\RemoteController;
use Carbon\CarbonImmutable;
use Illuminate\Auth\GenericUser;
use Illuminate\Foundation\DevCommands;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureDefaults();
        $this->configureDevices();
        $this->configureDevCommands();
    }

    /**
     * Configure default behaviors for production-ready applications.
     */
    protected function configureDefaults(): void
    {
        Date::use(CarbonImmutable::class);

        DB::prohibitDestructiveCommands(
            app()->isProduction(),
        );
    }

    /**
     * Phones have no account, so they are recognized by their browser session.
     */
    protected function configureDevices(): void
    {
        Auth::viaRequest('device', fn (Request $request): GenericUser => new GenericUser([
            'id' => (string) $request->session()->get(RemoteController::DEVICE_KEY),
        ]));
    }

    /**
     * Serve everything to the local network. Assets are built rather than served
     * by Vite, because a phone cannot reach a Vite server on "localhost".
     */
    protected function configureDevCommands(): void
    {
        DevCommands::artisan('serve:network', 'server');
        DevCommands::node('watch', 'vite');
    }
}
