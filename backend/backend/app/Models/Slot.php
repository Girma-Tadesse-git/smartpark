<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Laravel\Sanctum\HasApiTokens;

class Slot extends Model
{
    use HasFactory;
    use HasApiTokens;

    protected $fillable = [
        'slot_number',
        'status',
        'parking_slot_id',
        'agent_id',
        'has_check_in'
    ];
    
    /**
     * Get the parking slot that owns this slot
     */
    public function parkingSlot()
    {
        return $this->belongsTo(ParkingSlot::class, 'parking_slot_id');
    }
    
    /**
     * Get the agent that owns this slot through parking slot
     */
    public function agent()
    {
        return $this->hasOneThrough(
            User::class,
            ParkingSlot::class,
            'id', // Foreign key on parking_slots table
            'id', // Foreign key on users table
            'parking_slot_id', // Local key on slots table
            'agent_id' // Local key on parking_slots table
        );
    }
}
