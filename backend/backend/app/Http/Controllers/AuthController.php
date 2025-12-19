<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash; 
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Validation\ValidationException;
use App\Models\User; 
use App\Models\Customer;

class AuthController extends Controller
{
    /**
     * Handle user login and generate API token
     */
    public function login(Request $request)
    {
        try {
            $credentials = $request->validate([
                'email' => 'required|email',
                'password' => 'required|string|min:6',
            ]);
        } catch (ValidationException $e) {
            return response()->json([
                'status' => 'error',
                'message' => 'Validation failed',
                'errors' => $e->errors()
            ], 422);
        }

        // First, try to authenticate as User (Admin/Agent)
        $user = User::where('email', $credentials['email'])->first();

        if ($user && Hash::check($credentials['password'], $user->password)) {
            // Check if user is active
            if ($user->status !== 'active') {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Account is not active. Please contact administrator.'
                ], 403);
            }

            // Revoke all existing tokens for this user
            $user->tokens()->delete();

            // Create new API token with abilities based on role
            $abilities = $this->getUserAbilities($user->role);
            $token = $user->createToken('auth-token', $abilities)->plainTextToken;

            return response()->json([
                'status' => 'success',
                'message' => 'Login successful',
                'user' => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'role' => $user->role,
                    'phone' => $user->phone,
                    'user_code' => $user->user_code,
                    'status' => $user->status,
                ],
                'token' => $token,
                'token_type' => 'Bearer',
                'expires_in' => config('sanctum.expiration', 525600) // minutes
            ], 200);
        }

        // If not found as User, try Customer authentication
        $customer = Customer::where('email', $credentials['email'])->first();

        if ($customer && Hash::check($credentials['password'], $customer->password)) {
            // Revoke all existing tokens for this customer
            $customer->tokens()->delete();

            // Create new API token for customer
            $token = $customer->createToken('customer-auth-token', ['customer:*'])->plainTextToken;

            return response()->json([
                'status' => 'success',
                'message' => 'Customer login successful',
                'type' => 'customer',
                'data' => [
                    'id' => $customer->id,
                    'name' => $customer->full_name,
                    'email' => $customer->email,
                    'phone' => $customer->phone,
                ],
                'token' => $token,
                'token_type' => 'Bearer',
                'expires_in' => config('sanctum.expiration', 525600) // minutes
            ], 200);
        }

        // Invalid credentials
        return response()->json([
            'status' => 'error',
            'message' => 'Invalid credentials. Please check your email and password.'
        ], 401);
    }

    /**
     * Handle user logout and revoke token
     */
    public function logout(Request $request)
    {
        try {
            // Get the authenticated user (works for both User and Customer models)
            $user = $request->user();
            
            if (!$user) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'No authenticated user found'
                ], 401);
            }

            // Revoke the current access token
            $request->user()->currentAccessToken()->delete();

            return response()->json([
                'status' => 'success',
                'message' => 'Successfully logged out'
            ], 200);

        } catch (\Exception $e) {
            return response()->json([
                'status' => 'error',
                'message' => 'Logout failed',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    /**
     * Revoke all tokens for the authenticated user
     */
    public function logoutAll(Request $request)
    {
        try {
            $user = $request->user();
            
            if (!$user) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'No authenticated user found'
                ], 401);
            }

            // Revoke all tokens for this user
            $user->tokens()->delete();

            return response()->json([
                'status' => 'success',
                'message' => 'Successfully logged out from all devices'
            ], 200);

        } catch (\Exception $e) {
            return response()->json([
                'status' => 'error',
                'message' => 'Logout all failed',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    /**
     * Get current authenticated user information
     */
    public function me(Request $request)
    {
        try {
            $user = $request->user();
            
            if (!$user) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'No authenticated user found'
                ], 401);
            }

            // Check if it's a Customer or User model
            if ($user instanceof Customer) {
                return response()->json([
                    'status' => 'success',
                    'type' => 'customer',
                    'data' => [
                        'id' => $user->id,
                        'name' => $user->full_name,
                        'email' => $user->email,
                        'phone' => $user->phone,
                    ]
                ], 200);
            } else {
                return response()->json([
                    'status' => 'success',
                    'type' => 'user',
                    'user' => [
                        'id' => $user->id,
                        'name' => $user->name,
                        'email' => $user->email,
                        'role' => $user->role,
                        'phone' => $user->phone,
                        'user_code' => $user->user_code,
                        'status' => $user->status,
                    ]
                ], 200);
            }

        } catch (\Exception $e) {
            return response()->json([
                'status' => 'error',
                'message' => 'Failed to get user information',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    /**
     * Refresh the current token
     */
    public function refresh(Request $request)
    {
        try {
            $user = $request->user();
            
            if (!$user) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'No authenticated user found'
                ], 401);
            }

            // Revoke current token
            $request->user()->currentAccessToken()->delete();

            // Create new token
            if ($user instanceof Customer) {
                $token = $user->createToken('customer-auth-token', ['customer:*'])->plainTextToken;
            } else {
                $abilities = $this->getUserAbilities($user->role);
                $token = $user->createToken('auth-token', $abilities)->plainTextToken;
            }

            return response()->json([
                'status' => 'success',
                'message' => 'Token refreshed successfully',
                'token' => $token,
                'token_type' => 'Bearer',
                'expires_in' => config('sanctum.expiration', 525600)
            ], 200);

        } catch (\Exception $e) {
            return response()->json([
                'status' => 'error',
                'message' => 'Token refresh failed',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    /**
     * Send password reset link (CUSTOMERS ONLY)
     * Admin and Agent passwords should be managed through secure administrative processes
     */
    public function forgotPassword(Request $request)
    {
        try {
            $request->validate([
                'email' => 'required|email'
            ]);

            $email = $request->email;

            // Check if this is an admin or agent user - deny password reset for security
            $user = User::where('email', $email)->first();
            if ($user) {
                // Don't allow password reset for admin/agent users
                return response()->json([
                    'status' => 'error',
                    'message' => 'Password reset is not available for administrative accounts. Please contact your system administrator.'
                ], 403);
            }

            // Only allow password reset for customers
            $customer = Customer::where('email', $email)->first();
            if ($customer) {
                // Send password reset email
                $status = Password::broker('customers')->sendResetLink(['email' => $email]);
                
                if ($status === Password::RESET_LINK_SENT) {
                    return response()->json([
                        'status' => 'success',
                        'message' => 'Password reset link sent to your email address.'
                    ], 200);
                } else {
                    return response()->json([
                        'status' => 'error',
                        'message' => 'Failed to send password reset link. Please try again.'
                    ], 500);
                }
            }

            // Return error message if customer email doesn't exist
            return response()->json([
                'status' => 'error',
                'message' => 'No account found with this email address. Please check your email or contact support.'
            ], 404);

        } catch (ValidationException $e) {
            return response()->json([
                'status' => 'error',
                'message' => 'Validation failed',
                'errors' => $e->errors()
            ], 422);
        } catch (\Exception $e) {
            return response()->json([
                'status' => 'error',
                'message' => 'Failed to send password reset link',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    /**
     * Reset password (CUSTOMERS ONLY)
     * Admin and Agent passwords should be managed through secure administrative processes
     */
    public function resetPassword(Request $request)
    {
        try {
            $request->validate([
                'token' => 'required',
                'email' => 'required|email',
                'password' => 'required|min:8|confirmed',
            ]);

            // Check if this is an admin or agent user - deny password reset for security
            $user = User::where('email', $request->email)->first();
            if ($user) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Password reset is not available for administrative accounts. Please contact your system administrator.'
                ], 403);
            }

            // Only allow password reset for customers
            $status = Password::broker('customers')->reset(
                $request->only('email', 'password', 'password_confirmation', 'token'),
                function ($customer, $password) {
                    $customer->forceFill([
                        'password' => Hash::make($password)
                    ])->setRememberToken(Str::random(60));
                    $customer->save();
                    event(new PasswordReset($customer));
                }
            );

            if ($status === Password::PASSWORD_RESET) {
                return response()->json([
                    'status' => 'success',
                    'message' => 'Password has been reset successfully.'
                ], 200);
            }

            return response()->json([
                'status' => 'error',
                'message' => 'Invalid or expired password reset token.'
            ], 400);

        } catch (ValidationException $e) {
            return response()->json([
                'status' => 'error',
                'message' => 'Validation failed',
                'errors' => $e->errors()
            ], 422);
        } catch (\Exception $e) {
            return response()->json([
                'status' => 'error',
                'message' => 'Failed to reset password',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    /**
     * Get user abilities based on role
     */
    private function getUserAbilities(string $role): array
    {
        return match($role) {
            'admin' => [
                'admin:*',
                'user:*',
                'parking:*',
                'slot:*',
                'reservation:*',
                'payment:*',
                'report:*'
            ],
            'agent' => [
                'agent:*',
                'parking:read',
                'parking:update',
                'slot:*',
                'reservation:*',
                'payment:*',
                'checkin:*',
                'report:read'
            ],
            default => ['user:read']
        };
    }
}
