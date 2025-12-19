<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Car extends Model
{
    use HasFactory;
    
    protected $table = 'cars';
    protected $primaryKey = 'plate_number';
    public $incrementing = false;
    protected $keyType = 'string';

    protected $fillable = [
        'plate_number',
        'make',
        'model',
        'color',
        'unique_number'
    ];

    protected $casts = [
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    /**
     * Get all check-ins for this car.
     */
    public function checkIns(): HasMany
    {
        return $this->hasMany(CheckIn::class, 'plate_number', 'plate_number');
    }

    /**
     * Get the customer who owns this car.
     * Each car has exactly ONE customer via plate_number.
     */
    public function customer(): HasOne
    {
        return $this->hasOne(Customer::class, 'plate_number', 'plate_number');
    }
}