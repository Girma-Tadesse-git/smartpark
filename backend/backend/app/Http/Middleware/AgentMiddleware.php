<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;
use App\Models\User;

class AgentMiddleware
{
    /**
     * Handle an incoming request - Agent access (includes Admin)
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
                'message' => 'Agent access required',
                'code' => 'AGENT_REQUIRED'
            ], 403);
        }

        // Check if user has agent or admin role
        if (!in_array($user->role, ['agent', 'admin'])) {
            return response()->json([
                'status' => 'error',
                'message' => 'Agent or Admin privileges required',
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