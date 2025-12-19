<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use App\Models\Reservation;
use App\Models\Slot;
use App\Events\ReservationExpired;
use Carbon\Carbon;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\DB;

class AutoExpireReservations extends Command
{
    /**
     * The name and signature of the console command.
     * Usage: php artisan reservations:expire
     * Options: --dry-run (show what would be expired without actually doing it)
     */
    protected $signature = 'reservations:expire {--dry-run : Show what would be expired without making changes}';

    /**
     * The console command description.
     */
    protected $description = 'Automatically expire active reservations that have passed their expiration time';

    /**
     * Execute the console command.
     */
    public function handle()
    {
        $startTime = Carbon::now();
        $isDryRun = $this->option('dry-run');
        
        try {
            // Find all active reservations that have expired
            $expiredReservations = Reservation::where('status', 'active')
                ->where('expires_at', '<', Carbon::now())
                ->with(['slot.parkingSlot.agent']) // Eager load slot, parking slot, and agent relationships
                ->get();

            $expiredCount = $expiredReservations->count();

            if ($expiredCount === 0) {
                $this->info('No expired reservations found.');
                Log::info('AutoExpireReservations: No expired reservations found', [
                    'checked_at' => $startTime->toDateTimeString(),
                    'execution_time' => Carbon::now()->diffInMilliseconds($startTime) . 'ms'
                ]);
                return 0;
            }

            if ($isDryRun) {
                $this->warn("DRY RUN MODE - No changes will be made");
                $this->table(
                    ['ID', 'Plate Number', 'Slot ID', 'Expired At', 'Minutes Overdue'],
                    $expiredReservations->map(function ($reservation) {
                        return [
                            $reservation->id,
                            $reservation->plate_number,
                            $reservation->slot_id,
                            $reservation->expires_at->format('Y-m-d H:i:s'),
                            Carbon::now()->diffInMinutes($reservation->expires_at)
                        ];
                    })->toArray()
                );
                $this->info("Would expire {$expiredCount} reservations.");
                return 0;
            }

            // Use database transaction for data integrity
            DB::transaction(function () use ($expiredReservations) {
                $slotsToFree = [];
                
                foreach ($expiredReservations as $reservation) {
                    // Update reservation status to expired
                    $reservation->status = 'expired';
                    $reservation->save();
                    
                    // Broadcast the event immediately
                    event(new ReservationExpired($reservation));

                    // Collect slot IDs that need to be freed
                    if ($reservation->slot && $reservation->slot->status === 'reserved') {
                        $slotsToFree[] = $reservation->slot_id;
                    }
                }

                // Bulk update slots to 'free' status for better performance
                if (!empty($slotsToFree)) {
                    Slot::whereIn('id', $slotsToFree)
                        ->where('status', 'reserved')
                        ->update(['status' => 'free', 'updated_at' => Carbon::now()]);
                }
            });

            $executionTime = Carbon::now()->diffInMilliseconds($startTime);
            
            // Log the successful operation
            Log::info('AutoExpireReservations: Successfully expired reservations', [
                'expired_count' => $expiredCount,
                'execution_time' => $executionTime . 'ms',
                'processed_at' => $startTime->toDateTimeString(),
                'reservation_ids' => $expiredReservations->pluck('id')->toArray()
            ]);

            // Console output
            $this->info("Successfully expired {$expiredCount} reservations in {$executionTime}ms");
            
            // Show details if verbose
            if ($this->output->isVerbose()) {
                $this->table(
                    ['ID', 'Plate Number', 'Slot ID', 'Was Expired At'],
                    $expiredReservations->map(function ($reservation) {
                        return [
                            $reservation->id,
                            $reservation->plate_number,
                            $reservation->slot_id,
                            $reservation->expires_at->format('Y-m-d H:i:s')
                        ];
                    })->toArray()
                );
            }

            return 0;

        } catch (\Exception $e) {
            $executionTime = Carbon::now()->diffInMilliseconds($startTime);
            
            // Log the error
            Log::error('AutoExpireReservations: Failed to expire reservations', [
                'error' => $e->getMessage(),
                'execution_time' => $executionTime . 'ms',
                'processed_at' => $startTime->toDateTimeString(),
                'trace' => $e->getTraceAsString()
            ]);

            $this->error("Failed to expire reservations: " . $e->getMessage());
            return 1;
        }
    }
}
