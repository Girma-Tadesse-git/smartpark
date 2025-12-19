<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class CustomerOrAgentMiddleware
{
    /**
     * Handle an incoming request - Allow customers or agents
     *
     * @param  \Closure(\Illuminate\Http\Request): (\Symfony\Component\HttpFoundation\Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (!$user) {
            return response()->json([
                'status' => 'error',
                'message' => 'Authentication required'
            ], 401);
        }

        // Check if user is from User model (admin/agent) or Customer model
        $isUserModel = $user instanceof \App\Models\User;
        $isCustomerModel = $user instanceof \App\Models\Customer;

        if ($isUserModel && in_array($user->role, ['agent'])) {
            return $next($request);
        }

        if ($isCustomerModel) {
            return $next($request);
        }

        return response()->json([
            'status' => 'error',
            'message' => 'Access denied. Customer or Agent role required.'
        ], 403);
    }
}