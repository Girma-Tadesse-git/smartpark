<?php
namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Queue\SerializesModels;

class CarRegistrationMail extends Mailable
{
    use Queueable, SerializesModels;

    public $fullName;
    public $plateNumber;
    public $uniqueNumber;
    public $password;

    /**
     * Create a new message instance.
     */
    public function __construct($fullName, $plateNumber, $uniqueNumber, $password)
    {
        $this->fullName = $fullName;
        $this->plateNumber = $plateNumber;
        $this->uniqueNumber = $uniqueNumber;
        $this->password = $password;
    }

    /**
     * Build the message.
     */
    public function build()
    {
        return $this->subject('Your Smart Parking registration details')
                    ->markdown('emails.car_registration')
                    ->with([
                        'fullName' => $this->fullName,
                        'plateNumber' => $this->plateNumber,
                        'uniqueNumber' => $this->uniqueNumber,
                        'password' => $this->password,
                    ]);
    }
}
