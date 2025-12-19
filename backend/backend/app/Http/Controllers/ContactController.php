<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Log;
use App\Mail\ContactMail;

class ContactController extends Controller
{
    /**
     * Send contact form message
     */
    public function sendMessage(Request $request)
    {
        try {
            // Validate the request
            $validator = Validator::make($request->all(), [
                'name' => 'required|string|max:255',
                'email' => 'required|email|max:255',
                'subject' => 'required|string|max:255',
                'message' => 'required|string|max:2000'
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Validation failed',
                    'errors' => $validator->errors()
                ], 422);
            }

            $contactData = [
                'name' => $request->name,
                'email' => $request->email,
                'subject' => $request->subject,
                'message' => $request->message
            ];

            // Get system owner email from config or env
            $systemOwnerEmail = env('SYSTEM_OWNER_EMAIL', env('MAIL_FROM_ADDRESS', 'admin@smartparking.com'));

            // Send email to system owner
            Mail::to($systemOwnerEmail)->send(new ContactMail($contactData));

            // Also send a copy to the sender as confirmation
            try {
                Mail::to($request->email)->send(new ContactMail([
                    'name' => 'Smart Parking System',
                    'email' => $systemOwnerEmail,
                    'subject' => 'Thank you for contacting us - ' . $request->subject,
                    'message' => "Hello {$request->name},\n\nThank you for contacting us. We have received your message:\n\n\"{$request->message}\"\n\nWe will get back to you as soon as possible.\n\nBest regards,\nSmart Parking System Team"
                ]));
            } catch (\Exception $e) {
                // If sending confirmation fails, don't fail the whole request
                Log::warning('Failed to send contact form confirmation email: ' . $e->getMessage());
            }

            return response()->json([
                'status' => 'success',
                'message' => 'Your message has been sent successfully. We will get back to you soon!'
            ], 200);

        } catch (\Exception $e) {
            Log::error('Contact form error: ' . $e->getMessage());
            
            return response()->json([
                'status' => 'error',
                'message' => 'Failed to send message. Please try again later.',
                'error' => $e->getMessage()
            ], 500);
        }
    }
}