<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Symfony\Component\HttpFoundation\Response as HttpResponse;

class EnhancedRateLimitingMiddleware
{
    /**
     * Rate limiting configuration matrix
     */
    protected $rateLimits = [
        'public' => [
            'authentication' => ['requests' => 5, 'window' => 60],  // 5 per minute
            'read_operations' => ['requests' => 100, 'window' => 60], // 100 per minute
            'write_operations' => ['requests' => 20, 'window' => 60], // 20 per minute
            'file_operations' => ['requests' => 10, 'window' => 60],  // 10 per minute
            'reports' => ['requests' => 10, 'window' => 60],          // 10 per minute
        ],
        'customer' => [
            'authentication' => ['requests' => 5, 'window' => 60],   // 5 per minute
            'read_operations' => ['requests' => 200, 'window' => 60], // 200 per minute
            'write_operations' => ['requests' => 50, 'window' => 60], // 50 per minute
            'file_operations' => ['requests' => 20, 'window' => 60],  // 20 per minute
            'reports' => ['requests' => 30, 'window' => 60],          // 30 per minute
        ],
        'agent' => [
            'authentication' => ['requests' => 5, 'window' => 60],   // 5 per minute
            'read_operations' => ['requests' => 500, 'window' => 60], // 500 per minute
            'write_operations' => ['requests' => 200, 'window' => 60], // 200 per minute
            'file_operations' => ['requests' => 50, 'window' => 60],  // 50 per minute
            'reports' => ['requests' => 100, 'window' => 60],         // 100 per minute
        ],
        'admin' => [
            'authentication' => ['requests' => 5, 'window' => 60],    // 5 per minute
            'read_operations' => ['requests' => 1000, 'window' => 60], // 1000 per minute
            'write_operations' => ['requests' => 500, 'window' => 60], // 500 per minute
            'file_operations' => ['requests' => 100, 'window' => 60],  // 100 per minute
            'reports' => ['requests' => 200, 'window' => 60],          // 200 per minute
        ],
    ];

    /**
     * Progressive penalty configuration
     */
    protected $progressivePenalties = [
        1 => ['delay' => 0, 'block_duration' => 0],      // No penalty
        2 => ['delay' => 1, 'block_duration' => 60],     // 1 second delay, 1 minute block
        3 => ['delay' => 5, 'block_duration' => 300],    // 5 second delay, 5 minute block
        4 => ['delay' => 15, 'block_duration' => 900],   // 15 second delay, 15 minute block
        5 => ['delay' => 30, 'block_duration' => 3600],  // 30 second delay, 1 hour block
    ];

    /**
     * Handle an incoming request and apply enhanced rate limiting
     */
    public function handle(Request $request, Closure $next): HttpResponse
    {
        $userRole = $this->getUserRole($request);
        $operationType = $this->getOperationType($request);
        $identifier = $this->getIdentifier($request);

        // Check if user is currently blocked
        if ($this->isBlocked($identifier)) {
            $this->logRateLimitViolation($request, $userRole, $operationType, 'blocked');
            return $this->createRateLimitResponse('User temporarily blocked due to repeated violations', 429);
        }

        // Get rate limit for user role and operation type
        $rateLimit = $this->getRateLimit($userRole, $operationType);
        
        if (!$rateLimit) {
            // If no specific rate limit, apply default
            $rateLimit = ['requests' => 60, 'window' => 60];
        }

        // Check rate limit
        $cacheKey = $this->getCacheKey($identifier, $operationType);
        $requests = Cache::get($cacheKey, 0);

        if ($requests >= $rateLimit['requests']) {
            // Rate limit exceeded
            $violationCount = $this->incrementViolationCount($identifier);
            $penalty = $this->getPenalty($violationCount);
            
            // Apply progressive penalty
            if ($penalty['block_duration'] > 0) {
                $this->blockUser($identifier, $penalty['block_duration']);
            }

            $this->logRateLimitViolation($request, $userRole, $operationType, 'exceeded', [
                'requests' => $requests,
                'limit' => $rateLimit['requests'],
                'violation_count' => $violationCount,
                'penalty' => $penalty
            ]);

            return $this->createRateLimitResponse(
                'Rate limit exceeded. Please try again later.',
                429,
                [
                    'X-RateLimit-Limit' => $rateLimit['requests'],
                    'X-RateLimit-Remaining' => 0,
                    'X-RateLimit-Reset' => time() + $rateLimit['window'],
                    'Retry-After' => $rateLimit['window']
                ]
            );
        }

        // Increment request count
        Cache::put($cacheKey, $requests + 1, $rateLimit['window']);

        // Add rate limit headers to response
        $response = $next($request);
        
        $response->headers->set('X-RateLimit-Limit', $rateLimit['requests']);
        $response->headers->set('X-RateLimit-Remaining', max(0, $rateLimit['requests'] - $requests - 1));
        $response->headers->set('X-RateLimit-Reset', time() + $rateLimit['window']);

        return $response;
    }

    /**
     * Get user role from request
     */
    protected function getUserRole(Request $request): string
    {
        $user = $request->user();
        
        if (!$user) {
            return 'public';
        }

        // Check if it's a Customer model
        if ($user instanceof \App\Models\Customer) {
            return 'customer';
        }

        // Check if it's a User model with role
        if ($user instanceof \App\Models\User && isset($user->role)) {
            return $user->role; // admin or agent
        }

        return 'public';
    }

    /**
     * Determine operation type based on request
     */
    protected function getOperationType(Request $request): string
    {
        $path = $request->path();
        $method = $request->method();

        // Authentication endpoints
        if (in_array($path, ['api/login', 'api/logout', 'api/logout-all', 'api/refresh', 'api/forgot-password', 'api/reset-password'])) {
            return 'authentication';
        }

        // File operations
        if (str_contains($path, 'upload') || str_contains($path, 'image') || str_contains($path, 'file')) {
            return 'file_operations';
        }

        // Reports
        if (str_contains($path, 'report') || str_contains($path, 'analytics') || str_contains($path, 'dashboard')) {
            return 'reports';
        }

        // Write operations (POST, PUT, PATCH, DELETE)
        if (in_array($method, ['POST', 'PUT', 'PATCH', 'DELETE'])) {
            return 'write_operations';
        }

        // Default to read operations
        return 'read_operations';
    }

    /**
     * Get unique identifier for rate limiting
     */
    protected function getIdentifier(Request $request): string
    {
        $user = $request->user();
        
        if ($user) {
            $userType = $user instanceof \App\Models\Customer ? 'customer' : 'user';
            return $userType . ':' . $user->id;
        }

        // For unauthenticated requests, use IP address
        return 'ip:' . $request->ip();
    }

    /**
     * Get rate limit configuration for role and operation
     */
    protected function getRateLimit(string $role, string $operationType): ?array
    {
        return $this->rateLimits[$role][$operationType] ?? null;
    }

    /**
     * Generate cache key for rate limiting
     */
    protected function getCacheKey(string $identifier, string $operationType): string
    {
        return "rate_limit:{$identifier}:{$operationType}:" . floor(time() / 60);
    }

    /**
     * Check if user is currently blocked
     */
    protected function isBlocked(string $identifier): bool
    {
        $blockKey = "rate_limit_block:{$identifier}";
        return Cache::has($blockKey);
    }

    /**
     * Block user for specified duration
     */
    protected function blockUser(string $identifier, int $duration): void
    {
        $blockKey = "rate_limit_block:{$identifier}";
        Cache::put($blockKey, true, $duration);
    }

    /**
     * Increment violation count for progressive penalties
     */
    protected function incrementViolationCount(string $identifier): int
    {
        $violationKey = "rate_limit_violations:{$identifier}";
        $count = Cache::get($violationKey, 0) + 1;
        
        // Store violations for 24 hours
        Cache::put($violationKey, $count, 86400);
        
        return $count;
    }

    /**
     * Get penalty based on violation count
     */
    protected function getPenalty(int $violationCount): array
    {
        $level = min($violationCount, count($this->progressivePenalties));
        return $this->progressivePenalties[$level];
    }

    /**
     * Log rate limit violation
     */
    protected function logRateLimitViolation(Request $request, string $userRole, string $operationType, string $type, array $context = []): void
    {
        Log::warning('Rate limit violation', [
            'type' => $type,
            'user_role' => $userRole,
            'operation_type' => $operationType,
            'ip' => $request->ip(),
            'user_agent' => $request->userAgent(),
            'path' => $request->path(),
            'method' => $request->method(),
            'user_id' => $request->user()?->id,
            'context' => $context,
            'timestamp' => now()->toDateTimeString()
        ]);
    }

    /**
     * Create rate limit response
     */
    protected function createRateLimitResponse(string $message, int $status, array $headers = []): HttpResponse
    {
        $response = response()->json([
            'error' => 'Rate Limit Exceeded',
            'message' => $message,
            'status' => $status,
            'timestamp' => now()->toDateTimeString()
        ], $status);

        foreach ($headers as $key => $value) {
            $response->header($key, $value);
        }

        return $response;
    }
}