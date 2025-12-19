<?php

namespace App\Models;

use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;
use App\Notifications\CustomerResetPassword;

class Customer extends Authenticatable
{
    use HasApiTokens, Notifiable;
    //HasApiTokens: This trait is what allows the User model 
    // to create API authentication tokens using Sanctum
    protected $table = 'customers'; // Explicitly define the table name

    protected $fillable = [
        'plate_number',
        'full_name',
        'email',
        'phone',
        'address',
        'password',
    ];
/*$hidden property is an array listing attributes that should NOT appear when the model is converted to 
JSON (e.g., returned from an API).
Why?
To protect sensitive data from being exposed to users or clients.
The fields password and remember_token will NOT be included in the JSON output.* */
    protected $hidden = [
        'password',
        'remember_token',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'password' => 'hashed',
        ];
    }

    /**
     * Relationship: the car this customer owns
     * $this refers to the current instance of the Customer model.
     * The first 'plate_number' is the foreign key on the customers table (this model’s key).
     * The second 'plate_number' is the owner key on the cars table (the related model’s primary key).
     * 'plate_number' is the name of the column in the cars table that references the plate_number column in the cars table.
     * there for this(customers) models platenumber with the platenumber on the cars table will be connected
     * and the car() method will return the car instance that is connected to this customer.
     */
    public function car()
    {
        return $this->belongsTo(Car::class, 'plate_number', 'plate_number');
    }

     // This method is REQUIRED for the password reset system to work.
    // It tells Laravel which field to use for the email.
    public function getEmailForPasswordReset()
    {
        return $this->email;
    }

    /**
     * Send the password reset notification.
     */
    public function sendPasswordResetNotification($token)
    {
        $this->notify(new CustomerResetPassword($token));
    }

  
}
