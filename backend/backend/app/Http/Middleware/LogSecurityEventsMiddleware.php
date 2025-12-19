<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Cache;
use Symfony\Component\HttpFoundation\Response;

class LogSecurityEventsMiddleware
{
    /**
     * Security events to monitor
     */
    protected $securityEvents = [
        'authentication' => ['api/login', 'api/logout', 'api/logout-all'],
        'password_reset' => ['api/forgot-password', 'api/reset-password'],
        'user_management' => ['api/users', 'api/users/update'],
        'sensitive_data' => ['api/reports', 'api/admin', 'api/payments'],
        'file_operations' => ['upload', 'image', 'file'],
        'configuration' => ['api/settings', 'api/config'],
    ];

    /**
     * Suspicious activity patterns
     */
    protected $suspiciousPatterns = [
        'sql_injection' => ['union', 'select', 'drop', 'insert', 'update', 'delete', '--', ';'],
        'xss' => ['<script', 'javascript:', 'onerror=', 'onload=', 'alert('],
        'path_traversal' => ['../', '..\\', '/etc/passwd', '/windows/system32'],
        'command_injection' => ['|', '&&', ';', '`', '$()'],
        'php_injection' => ['<?php', '<?=', 'eval(', 'exec(', 'system('],
        'ldap_injection' => ['*)(', '*))%00', '*)(&'],
        'xpath_injection' => ["'", '"', 'or', 'and', 'concat(']
    ];

    /**
     * Handle an incoming request and log comprehensive security events
     */
    public function handle(Request $request, Closure $next): Response
    {
        $startTime = microtime(true);
        $response = $next($request);
        $endTime = microtime(true);
        $responseTime = $endTime - $startTime;

        // Log all security-relevant events
        $this->logSecurityEvent($request, $response, $responseTime);

        return $response;
    }

    /**
     * Log comprehensive security events
     */
    protected function logSecurityEvent(Request $request, Response $response, float $responseTime): void
    {
        $eventType = $this->determineEventType($request);
        $securityLevel = $this->determineSecurityLevel($request, $response);
        
        $logData = [
            'event_type' => $eventType,
            'security_level' => $securityLevel,
            'method' => $request->method(),
            'url' => $request->fullUrl(),
            'path' => $request->path(),
            'ip' => $request->ip(),
            'user_agent' => $request->userAgent(),
            'status_code' => $response->getStatusCode(),
            'response_time' => round($responseTime * 1000, 2) . 'ms',
            'user_id' => $request->user()?->id,
            'user_type' => $this->getUserType($request),
            'session_id' => session()->getId(),
            'timestamp' => now()->toDateTimeString(),
            'request_size' => strlen(json_encode($request->all())),
            'response_size' => strlen($response->getContent()),
        ];

        // Add specific event data based on type
        switch ($eventType) {
            case 'authentication':
                $this->logAuthenticationEvent($request, $response, $logData);
                break;
            case 'password_reset':
                $this->logPasswordResetEvent($request, $response, $logData);
                break;
            case 'user_management':
                $this->logUserManagementEvent($request, $response, $logData);
                break;
            case 'sensitive_data':
                $this->logSensitiveDataEvent($request, $response, $logData);
                break;
            case 'file_operations':
                $this->logFileOperationEvent($request, $response, $logData);
                break;
            case 'failed_request':
                $this->logFailedRequestEvent($request, $response, $logData);
                break;
        }

        // Check for suspicious activities
        $this->detectAndLogSuspiciousActivity($request, $response, $logData);

        // Monitor rate limiting violations
        $this->monitorRateLimiting($request, $logData);

        // Track security metrics
        $this->updateSecurityMetrics($eventType, $securityLevel, $response->getStatusCode());
    }

    /**
     * Determine the type of security event
     */
    protected function determineEventType(Request $request): string
    {
        $path = $request->path();
        
        foreach ($this->securityEvents as $eventType => $patterns) {
            foreach ($patterns as $pattern) {
                if (str_contains($path, $pattern)) {
                    return $eventType;
                }
            }
        }
        
        // Check for failed requests
        if ($request->attributes->get('response_status', 200) >= 400) {
            return 'failed_request';
        }
        
        return 'general';
    }

    /**
     * Determine security level of the event
     */
    protected function determineSecurityLevel(Request $request, Response $response): string
    {
        $statusCode = $response->getStatusCode();
        
        if ($statusCode >= 500) {
            return 'critical';
        } elseif ($statusCode >= 400) {
            return 'warning';
        } elseif ($this->isSensitiveEndpoint($request)) {
            return 'high';
        } else {
            return 'normal';
        }
    }

    /**
     * Check if endpoint handles sensitive data
     */
    protected function isSensitiveEndpoint(Request $request): bool
    {
        $sensitivePaths = ['admin', 'users', 'payments', 'reports', 'config'];
        $path = $request->path();
        
        foreach ($sensitivePaths as $sensitivePath) {
            if (str_contains($path, $sensitivePath)) {
                return true;
            }
        }
        
        return false;
    }

    /**
     * Get user type from request
     */
    protected function getUserType(Request $request): ?string
    {
        $user = $request->user();
        
        if (!$user) {
            return 'anonymous';
        }
        
        if ($user instanceof \App\Models\Customer) {
            return 'customer';
        }
        
        if ($user instanceof \App\Models\User) {
            return $user->role ?? 'user';
        }
        
        return 'unknown';
    }

    /**
     * Log authentication events
     */
    protected function logAuthenticationEvent(Request $request, Response $response, array &$logData): void
    {
        $email = $request->input('email', 'unknown');
        $success = $response->getStatusCode() === 200;
        
        $logData['auth_data'] = [
            'email' => $email,
            'success' => $success,
            'attempt_count' => $this->getAuthAttemptCount($request->ip(), $email),
        ];
        
        if ($success) {
            Log::info('Authentication successful', $logData);
            $this->resetAuthAttemptCount($request->ip(), $email);
        } else {
            Log::warning('Authentication failed', $logData);
            $this->incrementAuthAttemptCount($request->ip(), $email);
        }
    }

    /**
     * Log password reset events
     */
    protected function logPasswordResetEvent(Request $request, Response $response, array &$logData): void
    {
        $email = $request->input('email', 'unknown');
        
        $logData['password_reset_data'] = [
            'email' => $email,
            'endpoint' => $request->path(),
            'success' => $response->getStatusCode() === 200,
        ];
        
        Log::info('Password reset attempt', $logData);
    }

    /**
     * Log user management events
     */
    protected function logUserManagementEvent(Request $request, Response $response, array &$logData): void
    {
        $logData['user_management_data'] = [
            'action' => $request->method(),
            'target_email' => $request->input('email'),
            'role_change' => $request->input('role'),
            'status_change' => $request->input('status'),
            'success' => $response->getStatusCode() < 400,
        ];
        
        Log::warning('User management operation', $logData);
    }

    /**
     * Log sensitive data access events
     */
    protected function logSensitiveDataEvent(Request $request, Response $response, array &$logData): void
    {
        $logData['sensitive_data_access'] = [
            'data_type' => $this->determineSensitiveDataType($request),
            'access_granted' => $response->getStatusCode() < 400,
            'query_params' => $request->query(),
        ];
        
        Log::warning('Sensitive data access', $logData);
    }

    /**
     * Log file operation events
     */
    protected function logFileOperationEvent(Request $request, Response $response, array &$logData): void
    {
        $files = $request->allFiles();
        
        $logData['file_operation_data'] = [
            'file_count' => count($files),
            'file_names' => array_keys($files),
            'total_size' => $this->calculateTotalFileSize($files),
            'success' => $response->getStatusCode() < 400,
        ];
        
        Log::info('File operation', $logData);
    }

    /**
     * Log failed request events
     */
    protected function logFailedRequestEvent(Request $request, Response $response, array &$logData): void
    {
        $logData['failure_data'] = [
            'error_type' => $this->categorizeError($response->getStatusCode()),
            'response_content' => substr($response->getContent(), 0, 500),
        ];
        
        Log::error('Request failed', $logData);
    }

    /**
     * Detect and log suspicious activities
     */
    protected function detectAndLogSuspiciousActivity(Request $request, Response $response, array $logData): void
    {
        $requestData = json_encode($request->all());
        $url = $request->fullUrl();
        $headers = json_encode($request->headers->all());
        
        foreach ($this->suspiciousPatterns as $category => $patterns) {
            foreach ($patterns as $pattern) {
                if (stripos($requestData, $pattern) !== false || 
                    stripos($url, $pattern) !== false ||
                    stripos($headers, $pattern) !== false) {
                    
                    $suspiciousData = $logData;
                    $suspiciousData['suspicious_activity'] = [
                        'category' => $category,
                        'pattern' => $pattern,
                        'found_in' => $this->determinePatternLocation($pattern, $requestData, $url, $headers),
                        'risk_level' => $this->calculateRiskLevel($category),
                    ];
                    
                    Log::alert('Suspicious activity detected', $suspiciousData);
                    
                    // Auto-block high-risk activities
                    if ($this->calculateRiskLevel($category) >= 8) {
                        $this->blockSuspiciousIP($request->ip(), $category);
                    }
                    
                    break 2; // Exit both loops
                }
            }
        }
    }

    /**
     * Monitor rate limiting violations
     */
    protected function monitorRateLimiting(Request $request, array $logData): void
    {
        $rateLimitHeaders = [
            'X-RateLimit-Limit',
            'X-RateLimit-Remaining', 
            'Retry-After'
        ];
        
        $hasRateLimitHeaders = false;
        foreach ($rateLimitHeaders as $header) {
            if ($request->headers->has($header)) {
                $hasRateLimitHeaders = true;
                break;
            }
        }
        
        if ($hasRateLimitHeaders) {
            $rateLimitData = $logData;
            $rateLimitData['rate_limit_info'] = [
                'limit' => $request->headers->get('X-RateLimit-Limit'),
                'remaining' => $request->headers->get('X-RateLimit-Remaining'),
                'retry_after' => $request->headers->get('Retry-After'),
            ];
            
            Log::info('Rate limit activity', $rateLimitData);
        }
    }

    /**
     * Update security metrics
     */
    protected function updateSecurityMetrics(string $eventType, string $securityLevel, int $statusCode): void
    {
        $metricsKey = 'security_metrics:' . now()->format('Y-m-d');
        $metrics = Cache::get($metricsKey, []);
        
        // Update event type counters
        $metrics['events'][$eventType] = ($metrics['events'][$eventType] ?? 0) + 1;
        
        // Update security level counters
        $metrics['security_levels'][$securityLevel] = ($metrics['security_levels'][$securityLevel] ?? 0) + 1;
        
        // Update status code counters
        $statusCategory = $this->categorizeStatusCode($statusCode);
        $metrics['status_categories'][$statusCategory] = ($metrics['status_categories'][$statusCategory] ?? 0) + 1;
        
        Cache::put($metricsKey, $metrics, 86400); // Store for 24 hours
    }

    /**
     * Helper methods
     */
    
    protected function getAuthAttemptCount(string $ip, string $email): int
    {
        return Cache::get("auth_attempts:{$ip}:{$email}", 0);
    }
    
    protected function incrementAuthAttemptCount(string $ip, string $email): void
    {
        $key = "auth_attempts:{$ip}:{$email}";
        Cache::put($key, $this->getAuthAttemptCount($ip, $email) + 1, 3600);
    }
    
    protected function resetAuthAttemptCount(string $ip, string $email): void
    {
        Cache::forget("auth_attempts:{$ip}:{$email}");
    }
    
    protected function determineSensitiveDataType(Request $request): string
    {
        $path = $request->path();
        
        if (str_contains($path, 'payment')) return 'financial';
        if (str_contains($path, 'user')) return 'personal';
        if (str_contains($path, 'report')) return 'analytics';
        if (str_contains($path, 'admin')) return 'administrative';
        
        return 'general';
    }
    
    protected function calculateTotalFileSize(array $files): int
    {
        $totalSize = 0;
        foreach ($files as $file) {
            if (is_array($file)) {
                foreach ($file as $f) {
                    $totalSize += $f->getSize();
                }
            } else {
                $totalSize += $file->getSize();
            }
        }
        return $totalSize;
    }
    
    protected function categorizeError(int $statusCode): string
    {
        if ($statusCode >= 500) return 'server_error';
        if ($statusCode >= 400) return 'client_error';
        return 'unknown';
    }
    
    protected function determinePatternLocation(string $pattern, string $data, string $url, string $headers): array
    {
        $locations = [];
        if (stripos($data, $pattern) !== false) $locations[] = 'request_data';
        if (stripos($url, $pattern) !== false) $locations[] = 'url';
        if (stripos($headers, $pattern) !== false) $locations[] = 'headers';
        return $locations;
    }
    
    protected function calculateRiskLevel(string $category): int
    {
        $riskLevels = [
            'sql_injection' => 10,
            'command_injection' => 10,
            'php_injection' => 10,
            'xss' => 7,
            'path_traversal' => 8,
            'ldap_injection' => 6,
            'xpath_injection' => 5,
        ];
        
        return $riskLevels[$category] ?? 3;
    }
    
    protected function blockSuspiciousIP(string $ip, string $reason): void
    {
        $blockKey = "blocked_ip:{$ip}";
        $blockData = [
            'reason' => $reason,
            'blocked_at' => now()->toDateTimeString(),
            'expires_at' => now()->addHours(24)->toDateTimeString(),
        ];
        
        Cache::put($blockKey, $blockData, 86400); // Block for 24 hours
        
        Log::alert('IP address auto-blocked', [
            'ip' => $ip,
            'reason' => $reason,
            'duration' => '24 hours'
        ]);
    }
    
    protected function categorizeStatusCode(int $statusCode): string
    {
        if ($statusCode >= 200 && $statusCode < 300) return 'success';
        if ($statusCode >= 300 && $statusCode < 400) return 'redirect';
        if ($statusCode >= 400 && $statusCode < 500) return 'client_error';
        if ($statusCode >= 500) return 'server_error';
        return 'unknown';
    }
}