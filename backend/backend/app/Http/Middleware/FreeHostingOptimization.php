<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;

class FreeHostingOptimization
{
    /**
     * Handle an incoming request with optimizations for free hosting tiers.
     */
    public function handle(Request $request, Closure $next)
    {
        // 1. Add security headers for production
        if (app()->environment('production')) {
            $this->addSecurityHeaders($request);
        }

        // 2. Implement request throttling for free tiers
        if ($this->shouldThrottleRequest($request)) {
            return response()->json([
                'error' => 'Rate limit exceeded for free tier',
                'retry_after' => 60
            ], 429);
        }

        // 3. Enable response caching for static-like endpoints
        if ($this->isCacheableRequest($request)) {
            $cacheKey = $this->getCacheKey($request);
            $cachedResponse = Cache::get($cacheKey);
            
            if ($cachedResponse) {
                return response($cachedResponse['content'], $cachedResponse['status'])
                    ->withHeaders($cachedResponse['headers'] ?? [])
                    ->header('X-Cache', 'HIT');
            }
        }

        $response = $next($request);

        // 4. Cache successful responses
        if ($this->isCacheableRequest($request) && $response->getStatusCode() === 200) {
            $cacheKey = $this->getCacheKey($request);
            $cacheDuration = $this->getCacheDuration($request);
            
            Cache::put($cacheKey, [
                'content' => $response->getContent(),
                'status' => $response->getStatusCode(),
                'headers' => $response->headers->all()
            ], $cacheDuration);
            
            $response->header('X-Cache', 'MISS');
        }

        // 5. Add performance headers
        $response->header('X-Free-Tier', 'true');
        $response->header('X-Optimized', 'true');

        return $response;
    }

    /**
     * Add security headers for production
     */
    private function addSecurityHeaders(Request $request): void
    {
        header('X-Content-Type-Options: nosniff');
        header('X-Frame-Options: DENY');
        header('X-XSS-Protection: 1; mode=block');
        header('Referrer-Policy: strict-origin-when-cross-origin');
        header('Permissions-Policy: geolocation=(), microphone=(), camera=()');
        
        // CORS headers for free hosting
        if ($request->getMethod() === 'OPTIONS') {
            header('Access-Control-Allow-Origin: ' . env('SANCTUM_STATEFUL_DOMAINS', '*'));
            header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
            header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');
            header('Access-Control-Max-Age: 86400');
        }
    }

    /**
     * Check if request should be throttled based on free tier limits
     */
    private function shouldThrottleRequest(Request $request): bool
    {
        $ip = $request->ip();
        $key = "throttle:free_tier:{$ip}";
        
        $requests = Cache::get($key, 0);
        
        // Allow 60 requests per minute for free tier
        if ($requests >= 60) {
            Log::warning("Rate limit exceeded for IP: {$ip}");
            return true;
        }
        
        Cache::put($key, $requests + 1, 60);
        return false;
    }

    /**
     * Check if request can be cached
     */
    private function isCacheableRequest(Request $request): bool
    {
        // Only cache GET requests
        if ($request->getMethod() !== 'GET') {
            return false;
        }

        // Don't cache authenticated requests with dynamic content
        if ($request->bearerToken()) {
            return false;
        }

        // Cache public endpoints
        $cacheableRoutes = [
            '/api/health',
            '/api/test',
            '/api/parking-slots',
            '/api/websocket/config',
            '/api/websocket/check',
        ];

        $path = $request->getPathInfo();
        
        foreach ($cacheableRoutes as $route) {
            if (str_starts_with($path, $route)) {
                return true;
            }
        }

        return false;
    }

    /**
     * Generate cache key for request
     */
    private function getCacheKey(Request $request): string
    {
        $path = $request->getPathInfo();
        $query = http_build_query($request->query());
        
        return 'api_cache:' . md5($path . $query);
    }

    /**
     * Get cache duration based on endpoint
     */
    private function getCacheDuration(Request $request): int
    {
        $path = $request->getPathInfo();
        
        // Health check can be cached for 1 minute
        if (str_starts_with($path, '/api/health')) {
            return 60;
        }
        
        // Public parking slots for 5 minutes
        if (str_starts_with($path, '/api/parking-slots')) {
            return 300;
        }
        
        // WebSocket config for 10 minutes
        if (str_starts_with($path, '/api/websocket')) {
            return 600;
        }
        
        // Default cache for 2 minutes
        return 120;
    }
}