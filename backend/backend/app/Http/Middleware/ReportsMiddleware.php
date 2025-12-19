<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use App\Models\User;

class ReportsMiddleware
{
    /**
     * Handle an incoming request for reports access.
     * Only agents and admins can access reports.
     *
     * @param  \Illuminate\Http\Request  $request
     * @param  \Closure(\Illuminate\Http\Request): (\Illuminate\Http\Response|\Illuminate\Http\RedirectResponse)  $next
     * @return \Illuminate\Http\Response|\Illuminate\Http\RedirectResponse
     */
    public function handle(Request $request, Closure $next)
    {
        // Check if user email is provided in request
        $email = $request->input('email') ?? $request->input('UserEmail');
        
        if (!$email) {
            return response()->json([
                'message' => 'Email is required for reports access',
                'error' => 'MISSING_EMAIL'
            ], 400);
        }

        // Find user by email
        $user = User::where('email', $email)->first();

        if (!$user) {
            return response()->json([
                'message' => 'User not found',
                'error' => 'USER_NOT_FOUND'
            ], 404);
        }

        // Check if user has appropriate role
        if (!in_array($user->role, ['agent', 'admin'])) {
            return response()->json([
                'message' => 'Access denied. Only agents and admins can access reports.',
                'error' => 'INSUFFICIENT_PERMISSIONS',
                'user_role' => $user->role
            ], 403);
        }

        // Check if user is active
        if ($user->status !== 'active') {
            return response()->json([
                'message' => 'Access denied. User account is not active.',
                'error' => 'INACTIVE_USER',
                'user_status' => $user->status
            ], 403);
        }

        // Add user to request for use in controller
        $request->merge(['authenticated_user' => $user]);

        return $next($request);
    }
}