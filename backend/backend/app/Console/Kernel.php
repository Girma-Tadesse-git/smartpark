<?php

namespace App\Console;

use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Foundation\Console\Kernel as ConsoleKernel;

class Kernel extends ConsoleKernel
{
    /**
     * Define the application's command schedule.
     */
    protected function schedule(Schedule $schedule): void
    {
        // Test with a simple closure first
        $schedule->call(function () {
            \Illuminate\Support\Facades\Artisan::call('reservations:expire');
        })->everyMinute()->name('expire-reservations');
        
        // Also try the direct command approach
        $schedule->command('reservations:expire')->everyMinute()->name('expire-reservations-direct');
    }

    /**
     * Register the commands for the application.
     */
    protected function commands()
    {
        $this->load(__DIR__.'/Commands');

        require base_path('routes/console.php');
    }
}
