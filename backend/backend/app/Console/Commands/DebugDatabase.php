<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use App\Models\User;
use App\Models\ParkingSlot;

class DebugDatabase extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'app:debug-database';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Debug database contents for users and parking slots';

    /**
     * Execute the console command.
     */
    public function handle()
    {
        $this->info('=== USERS TABLE ===');
        $users = User::select('id', 'name', 'email', 'role', 'status')->get();
        foreach ($users as $user) {
            $this->line(sprintf(
                'ID: %d | Name: %s | Email: %s | Role: %s | Status: %s', 
                $user->id, 
                $user->name, 
                $user->email, 
                $user->role, 
                $user->status
            ));
        }

        $this->info('\n=== PARKING SLOTS TABLE ===');
        $parkingSlots = ParkingSlot::select('id', 'location_name', 'agent_id', 'image_path', 'status')
            ->with(['agent:id,name,email'])
            ->get();
            
        foreach ($parkingSlots as $slot) {
            $this->line(sprintf(
                'ID: %d | Location: %s | Agent ID: %s | Agent: %s (%s) | Image: %s | Status: %s',
                $slot->id,
                $slot->location_name,
                $slot->agent_id ?? 'NULL',
                $slot->agent->name ?? 'N/A',
                $slot->agent->email ?? 'N/A',
                $slot->image_path ?? 'NULL',
                $slot->status
            ));
        }

        $this->info('\n=== SUMMARY ===');
        $this->line('Total Users: ' . $users->count());
        $this->line('Total Parking Slots: ' . $parkingSlots->count());
        $this->line('Slots with Images: ' . $parkingSlots->whereNotNull('image_path')->count());
        $this->line('Slots without Agent: ' . $parkingSlots->whereNull('agent_id')->count());
        
        return 0;
    }
}
