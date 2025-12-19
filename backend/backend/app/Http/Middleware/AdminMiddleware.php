<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;
use App\Models\User;

class AdminMiddleware
{
    /**
     * Handle an incoming request - Admin only access
     *
     * @param  \Closure(\Illuminate\Http\Request): (\Symfony\Component\HttpFoundation\Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        // Check if user is authenticated
        if (!$user) {
            return response()->json([
                'status' => 'error',
                'message' => 'Authentication required',
                'code' => 'UNAUTHENTICATED'
            ], 401);
        }

        // Check if user is a User model (not Customer)
        if (!($user instanceof User)) {
            return response()->json([
                'status' => 'error',
                'message' => 'Admin access required',
                'code' => 'ADMIN_REQUIRED'
            ], 403);
        }

        // Check if user has admin role
        if ($user->role !== 'admin') {
            return response()->json([
                'status' => 'error',
                'message' => 'Admin privileges required',
                'code' => 'INSUFFICIENT_PRIVILEGES'
            ], 403);
        }

        // Check if user is active
        if ($user->status !== 'active') {
            return response()->json([
                'status' => 'error',
                'message' => 'Account is inactive',
                'code' => 'INACTIVE_ACCOUNT'
            ], 403);
        }

        return $next($request);
    }
}