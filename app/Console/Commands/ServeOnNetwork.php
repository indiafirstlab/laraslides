<?php

namespace App\Console\Commands;

use Illuminate\Foundation\Console\ServeCommand;
use Override;
use Symfony\Component\Console\Attribute\AsCommand;

#[AsCommand(name: 'serve:network')]
class ServeOnNetwork extends ServeCommand
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'serve:network
                    {--host= : The host address to serve the application on}
                    {--port= : The port to serve the application on}
                    {--tries=10 : The max number of ports to attempt to serve from}
                    {--no-reload : Do not reload the development server on .env file changes}';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Serve the application to phones on the local network, with room for large uploads';

    #[Override]
    protected function configureDefaults(): void
    {
        parent::configureDefaults();

        $this->getDefinition()->getOption('host')->setDefault('0.0.0.0');
    }

    /**
     * Get the full server command.
     *
     * @return array<int, string>
     */
    #[Override]
    protected function serverCommand(): array
    {
        $command = parent::serverCommand();

        array_splice($command, (int) array_search('-S', $command, true), 0, [
            '-d', 'upload_max_filesize=100M',
            '-d', 'post_max_size=110M',
        ]);

        return $command;
    }
}
