@component('mail::message')
# New Contact Form Message

**From:** {{ $name }}  
**Email:** {{ $email }}  
**Subject:** {{ $subject }}  
**Sent:** {{ $timestamp }}

---

## Message:

{{ $message }}

---

@component('mail::panel')
This message was sent through the Smart Parking System contact form.
@endcomponent

Thanks,<br>
Smart Parking System
@endcomponent