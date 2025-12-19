<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Laravel\Sanctum\PersonalAccessToken;
use Symfony\Component\HttpFoundation\Response;

class TokenSecurityMiddleware
{
    /**
     * Token configuration
     */
    protected $tokenConfig = [
        'max_lifetime' => 1440, // 24 hours in minutes
        'refresh_threshold' => 240, // 4 hours - when to refresh token
        'max_tokens_per_user' => 5, // Maximum active tokens per user
        'blacklist_duration' => 86400, // 24 hours for blacklisted tokens
    ];

    /**
     * Handle an incoming request and apply token security measures
     */
    public function handle(Request $request, Closure $next): Response
    {
        // Skip token security for non-authenticated routes
        if (!$request->bearerToken()) {
            return $next($request);
        }

        $token = $request->bearerToken();
        
        // Check if token is blacklisted (only if token exists)
        if ($token && $this->isTokenBlacklisted($token)) {
            $this->logSecurityEvent($request, 'blacklisted_token_used', ['token' => substr($token, 0, 10) . '...']);
            return $this->createSecurityResponse('Token has been revoked', 401);
        }

        // Get the authenticated user and their token
        $user = $request->user();
        
        // Skip token security checks for unauthenticated requests
        if (!$user) {
            return $next($request);
        }
        
        $accessToken = $user->currentAccessToken();

        if (!$accessToken) {
            return $next($request);
        }

        // Check token expiration
        if ($this->isTokenExpired($accessToken)) {
            $this->logSecurityEvent($request, 'expired_token_used', [
                'user_id' => $user->id,
                'token_id' => $accessToken->id
            ]);
            return $this->createSecurityResponse('Token has expired', 401);
        }

        // Check if token needs rotation
        if ($this->shouldRotateToken($accessToken)) {
            $newToken = $this->rotateToken($user, $accessToken);
            if ($newToken) {
                // Add new token to response headers
                $response = $next($request);
                $response->headers->set('X-New-Token', $newToken);
                $response->headers->set('X-Token-Rotated', 'true');
                
                $this->logSecurityEvent($request, 'token_rotated', [
                    'user_id' => $user->id,
                    'old_token_id' => $accessToken->id
                ]);
                
                return $response;
            }
        }

        // Enforce maximum tokens per user
        $this->enforceTokenLimit($user);

        // Update token last used timestamp
        $this->updateTokenActivity($accessToken, $request);

        return $next($request);
    }

    /**
     * Check if token is blacklisted
     */
    protected function isTokenBlacklisted(string $token): bool
    {
        $hashedToken = hash('sha256', $token);
        return Cache::has("blacklisted_token:{$hashedToken}");
    }

    /**
     * Check if token is expired based on configuration
     */
    protected function isTokenExpired(PersonalAccessToken $token): bool
    {
        $maxLifetime = $this->tokenConfig['max_lifetime'];
        $createdAt = $token->created_at;
        $expiresAt = $createdAt->addMinutes($maxLifetime);
        
        return now()->greaterThan($expiresAt);
    }

    /**
     * Check if token should be rotated
     */
    protected function shouldRotateToken(PersonalAccessToken $token): bool
    {
        $refreshThreshold = $this->tokenConfig['refresh_threshold'];
        $lastUsed = $token->last_used_at ?? $token->created_at;
        $refreshTime = $lastUsed->addMinutes($refreshThreshold);
        
        return now()->greaterThan($refreshTime);
    }

    /**
     * Rotate token and blacklist the old one
     */
    protected function rotateToken($user, PersonalAccessToken $oldToken): ?string
    {
        try {
            // Create new token with same abilities
            $abilities = $oldToken->abilities ?? ['*'];
            $newToken = $user->createToken('rotated-auth-token', $abilities);
            
            // Blacklist old token
            $this->blacklistToken($oldToken->token);
            
            // Delete old token from database
            $oldToken->delete();
            
            return $newToken->plainTextToken;
            
        } catch (\Exception $e) {
            Log::error('Token rotation failed', [
                'user_id' => $user->id,
                'token_id' => $oldToken->id,
                'error' => $e->getMessage()
            ]);
            return null;
        }
    }

    /**
     * Blacklist a token
     */
    protected function blacklistToken(string $token): void
    {
        $hashedToken = hash('sha256', $token);
        $duration = $this->tokenConfig['blacklist_duration'];
        
        Cache::put("blacklisted_token:{$hashedToken}", true, $duration);
    }

    /**
     * Enforce maximum tokens per user
     */
    protected function enforceTokenLimit($user): void
    {
        $maxTokens = $this->tokenConfig['max_tokens_per_user'];
        $tokenCount = $user->tokens()->count();
        
        if ($tokenCount > $maxTokens) {
            // Delete oldest tokens
            $excessTokens = $tokenCount - $maxTokens;
            $oldestTokens = $user->tokens()
                ->orderBy('last_used_at', 'asc')
                ->limit($excessTokens)
                ->get();
            
            foreach ($oldestTokens as $token) {
                $this->blacklistToken($token->token);
                $token->delete();
            }
            
            Log::info('Excess tokens removed', [
                'user_id' => $user->id,
                'removed_count' => $excessTokens,
                'remaining_count' => $maxTokens
            ]);
        }
    }

    /**
     * Update token activity
     */
    protected function updateTokenActivity(PersonalAccessToken $token, Request $request): void
    {
        // Update last used timestamp and IP
        $token->forceFill([
            'last_used_at' => now(),
        ])->save();

        // Store IP binding information
        $this->updateTokenBinding($token, $request);
    }

    /**
     * Update token binding information
     */
    protected function updateTokenBinding(PersonalAccessToken $token, Request $request): void
    {
        $cacheKey = "token_binding:{$token->id}";
        $bindingInfo = [
            'ip_address' => $request->ip(),
            'user_agent' => $request->userAgent(),
            'last_seen' => now()->toDateTimeString()
        ];
        
        // Store binding info for security monitoring
        Cache::put($cacheKey, $bindingInfo, 86400); // 24 hours
        
        // Check for suspicious activity
        $this->checkTokenBinding($token, $request, $bindingInfo);
    }

    /**
     * Check for suspicious token usage patterns
     */
    protected function checkTokenBinding(PersonalAccessToken $token, Request $request, array $currentBinding): void
    {
        $cacheKey = "token_binding:{$token->id}";
        $previousBinding = Cache::get($cacheKey);
        
        if ($previousBinding) {
            $ipChanged = $previousBinding['ip_address'] !== $currentBinding['ip_address'];
            $userAgentChanged = $previousBinding['user_agent'] !== $currentBinding['user_agent'];
            
            if ($ipChanged || $userAgentChanged) {
                $this->logSecurityEvent($request, 'suspicious_token_usage', [
                    'token_id' => $token->id,
                    'user_id' => $token->tokenable_id,
                    'ip_changed' => $ipChanged,
                    'user_agent_changed' => $userAgentChanged,
                    'previous_ip' => $previousBinding['ip_address'],
                    'current_ip' => $currentBinding['ip_address'],
                    'previous_ua' => $previousBinding['user_agent'],
                    'current_ua' => $currentBinding['user_agent']
                ]);
                
                // Consider auto-revoking token if changes are too suspicious
                if ($ipChanged && $userAgentChanged) {
                    $this->blacklistToken($token->token);
                    $token->delete();
                    
                    Log::alert('Token auto-revoked due to suspicious activity', [
                        'token_id' => $token->id,
                        'user_id' => $token->tokenable_id
                    ]);
                }
            }
        }
    }

    /**
     * Log security events
     */
    protected function logSecurityEvent(Request $request, string $eventType, array $context = []): void
    {
        Log::warning('Token security event', [
            'event_type' => $eventType,
            'ip' => $request->ip(),
            'user_agent' => $request->userAgent(),
            'url' => $request->fullUrl(),
            'method' => $request->method(),
            'context' => $context,
            'timestamp' => now()->toDateTimeString()
        ]);
    }

    /**
     * Create security response
     */
    protected function createSecurityResponse(string $message, int $status): Response
    {
        return response()->json([
            'error' => 'Token Security Violation',
            'message' => $message,
            'status' => $status,
            'timestamp' => now()->toDateTimeString()
        ], $status);
    }
}