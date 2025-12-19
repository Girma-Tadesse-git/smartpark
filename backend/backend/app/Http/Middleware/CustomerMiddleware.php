<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;
use App\Models\Customer;

class CustomerMiddleware
{
    /**
     * Handle an incoming request - Customer only access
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

        // Check if user is a Customer model
        if (!($user instanceof Customer)) {
            return response()->json([
                'status' => 'error',
                'message' => 'Customer access required',
                'code' => 'CUSTOMER_REQUIRED'
            ], 403);
        }

        return $next($request);
    }
}