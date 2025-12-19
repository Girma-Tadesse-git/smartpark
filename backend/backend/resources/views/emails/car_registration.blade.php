@component('mail::message')

# Welcome to Smart Parking, {{ $fullName }}!

Your vehicle with plate number **{{ $plateNumber }}** has been successfully registered.

Below are your access details — keep them safe and do not share them with others.

**Unique Number:** {{ $uniqueNumber }}

**Password:** {{ $password }}

@component('mail::button', ['url' => config('app.url')])
Go to Smart Parking
@endcomponent

If you did not register this vehicle, please contact support immediately.

Thanks,
The Smart Parking Team

@endcomponent
