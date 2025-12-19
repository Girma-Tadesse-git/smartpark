<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class AgentOnlyMiddleware
{
    /**
     * Handle an incoming request - Allow only agents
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

        if ($user->role !== 'agent') {
            return response()->json([
                'status' => 'error',
                'message' => 'Access denied. Agent role required.'
            ], 403);
        }

        return $next($request);
    }
}