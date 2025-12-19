<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Validator;
use Symfony\Component\HttpFoundation\Response;

class InputValidationMiddleware
{
    /**
     * Comprehensive validation rules for different endpoints
     */
    protected $validationRules = [
        // Authentication endpoints
        'api/login' => [
            'email' => 'required|email|max:255',
            'password' => 'required|string|min:6|max:255',
        ],
        'api/register' => [
            'email' => 'required|email|max:255|unique:users,email|unique:customers,email',
            'password' => 'required|string|min:8|max:255|regex:/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/',
            'name' => 'required|string|max:255|regex:/^[a-zA-Z\s]+$/',
            'phone' => 'nullable|string|max:20|regex:/^[\+\d\s\-\(\)]+$/',
        ],
        'api/forgot-password' => [
            'email' => 'required|email|max:255',
        ],
        'api/reset-password' => [
            'email' => 'required|email|max:255',
            'password' => 'required|string|min:8|max:255|confirmed|regex:/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/',
            'token' => 'required|string|max:255',
        ],

        // User management
        'api/users' => [
            'name' => 'required|string|max:255|regex:/^[a-zA-Z\s]+$/',
            'email' => 'required|email|max:255|unique:users,email',
            'role' => 'required|in:admin,agent',
            'phone' => 'nullable|string|max:20|regex:/^[\+\d\s\-\(\)]+$/',
            'password' => 'required|string|min:8|max:255|regex:/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/',
        ],
        'api/users/update' => [
            'name' => 'sometimes|string|max:255|regex:/^[a-zA-Z\s]+$/',
            'email' => 'sometimes|email|max:255',
            'role' => 'sometimes|in:admin,agent',
            'phone' => 'sometimes|nullable|string|max:20|regex:/^[\+\d\s\-\(\)]+$/',
            'password' => 'sometimes|string|min:8|max:255|regex:/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/',
            'status' => 'sometimes|in:active,inactive',
        ],

        // Car management
        'api/cars' => [
            'plate_number' => 'required|string|max:20|regex:/^[A-Za-z0-9\-\s]+$/|unique:cars,plate_number',
            'make' => 'required|string|max:100|regex:/^[a-zA-Z\s]+$/',
            'model' => 'required|string|max:100|regex:/^[a-zA-Z0-9\s\-]+$/',
            'color' => 'required|string|max:50|regex:/^[a-zA-Z\s]+$/',
            'customer_id' => 'required|integer|exists:customers,id',
        ],

        // Reservation management
        'api/reservations/make' => [
            'plate_number' => 'required|string|max:20|regex:/^[A-Za-z0-9\-\s]+$/',
            'slot_id' => 'required|integer|exists:slots,id',
        ],
        'api/reservations/cancel' => [
            'plate_number' => 'required|string|max:20|regex:/^[A-Za-z0-9\-\s]+$/',
            'unique_number' => 'required|string|size:6|regex:/^[A-Z0-9]{6}$/',
        ],

        // Check-in/Check-out management
        'api/check-ins' => [
            'car_id' => 'required|string|max:20|regex:/^[A-Za-z0-9\-\s]+$/',
            'slot_id' => 'required|integer|exists:slots,id',
        ],
        'api/check-outs' => [
            'slot_id' => 'required|integer|exists:slots,id',
            'payment_confirmed' => 'sometimes|boolean',
        ],
        'api/cars/in-checkins' => [
            'plate_number' => 'required|string|max:20|regex:/^[A-Za-z0-9\-\s]+$/',
        ],
        'api/check-ins/car-activity' => [
            'plate_number' => 'required|string|max:20|regex:/^[A-Za-z0-9\-\s]+$/',
        ],
        'api/check-in/from-reservation' => [
            'email' => 'required|email|max:255',
            'plate_number' => 'required|string|max:20|regex:/^[A-Za-z0-9\-\s]+$/',
        ],
        'api/payment/check-in' => [
            'plate_number' => 'required|string|max:20|regex:/^[A-Za-z0-9\-\s]+$/',
            'slot_id' => 'required|integer|exists:slots,id',
            'amount' => 'required|numeric|min:0',
        ],
        'api/today/check-ins' => [
            'UserEmail' => 'required|email|max:255',
        ],
        'api/customers/get-by-plate' => [
            'plate_number' => 'required|string|max:20|regex:/^[A-Za-z0-9\-\s]+$/',
        ],

        // File upload
        'api/parking-slots/upload-image' => [
            'image' => 'required|image|mimes:jpeg,png,jpg,gif|max:2048',
            'parking_slot_id' => 'required|integer|exists:parking_slots,id',
        ],

        // Generic patterns for API endpoints
        'patterns' => [
            'id_parameter' => 'required|integer|min:1|max:999999999',
            'search_query' => 'nullable|string|max:255|regex:/^[a-zA-Z0-9\s\-\_\.]+$/',
            'page_number' => 'nullable|integer|min:1|max:1000',
            'per_page' => 'nullable|integer|min:1|max:100',
        ],
    ];

    /**
     * Dangerous patterns that should be blocked
     */
    protected $dangerousPatterns = [
        'sql_injection' => [
            '/(\bunion\b.*\bselect\b)/i',
            '/(\bselect\b.*\bfrom\b)/i',
            '/(\bdrop\b.*\btable\b)/i',
            '/(\binsert\b.*\binto\b)/i',
            '/(\bupdate\b.*\bset\b)/i',
            '/(\bdelete\b.*\bfrom\b)/i',
            '/(\bexec\b.*\()/i',
            '/(\bexecute\b.*\()/i',
        ],
        'xss' => [
            '/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/i',
            '/javascript:/i',
            '/vbscript:/i',
            '/onload\s*=/i',
            '/onerror\s*=/i',
            '/onclick\s*=/i',
            '/onmouseover\s*=/i',
            '/alert\s*\(/i',
            '/document\.cookie/i',
            '/document\.write/i',
        ],
        'path_traversal' => [
            '/\.\.\//',
            '/\.\.\\//',
            '/\/etc\/passwd/',
            '/\/windows\/system32/',
            '/\.\.\\\\/',
        ],
        'command_injection' => [
            // Removed overly broad patterns that cause false positives
            // '/\|/', '/&&/', '/;/' - too aggressive
            '/\|\s*(cat|ls|dir|type|echo|wget|curl)/i',
            '/&&\s*(cat|ls|dir|type|echo|wget|curl)/i',
            '/;\s*(cat|ls|dir|type|echo|wget|curl|rm|del)/i',
            '/`/',
            '/\$\(/',
            '/\${/',
        ],
        'php_injection' => [
            '/<\?php/i',
            '/<\?=/i',
            '/eval\s*\(/i',
            '/exec\s*\(/i',
            '/system\s*\(/i',
            '/shell_exec\s*\(/i',
            '/file_get_contents\s*\(/i',
        ],
    ];

    /**
     * Handle an incoming request and apply comprehensive input validation
     */
    public function handle(Request $request, Closure $next): Response
    {
        // Skip validation for certain routes
        if ($this->shouldSkipValidation($request)) {
            return $next($request);
        }

        // 1. Check for dangerous patterns
        if ($this->containsDangerousPatterns($request)) {
            $this->logSecurityThreat($request, 'dangerous_patterns');
            return $this->createSecurityResponse('Request contains potentially dangerous content', 400);
        }

        // 2. Validate request size
        if ($this->exceedsRequestSizeLimit($request)) {
            $this->logSecurityThreat($request, 'request_size_exceeded');
            return $this->createSecurityResponse('Request size too large', 413);
        }

        // 3. Apply endpoint-specific validation
        $validationErrors = $this->validateEndpoint($request);
        if ($validationErrors) {
            $this->logValidationFailure($request, $validationErrors);
            return response()->json([
                'error' => 'Validation Failed',
                'message' => 'The request contains invalid data',
                'errors' => $validationErrors,
                'timestamp' => now()->toDateTimeString()
            ], 422);
        }

        // 4. Sanitize input data
        $this->sanitizeRequestData($request);

        // 5. Add security headers to response
        $response = $next($request);
        
        return $this->addSecurityHeaders($response);
    }

    /**
     * Check if validation should be skipped for this request
     */
    protected function shouldSkipValidation(Request $request): bool
    {
        $skipPaths = [
            'api/health',
            'api/status',
            'api/home',
            'api/debug-auth',
            'api/login',              // Skip validation for login endpoint
            'api/forgot-password',    // Skip validation for password reset
            'api/reset-password',     // Skip validation for password reset
            // Dashboard statistics endpoints
            'api/users',              // Allow GET requests for user listing
            'api/users/count',
            'api/users/active/count',
            'api/users/agents/count',
            'api/parking-slots/total/count',
            'api/parking-slots/available/count',
            'api/parking-slots',  // Allow GET requests for parking slots
            'api/payments/today/revenue',
            'api/revenue/by-area',
            'api/cars',               // Allow GET requests for cars with pagination
            // Image upload endpoints (file uploads need special handling)
            'api/parking-slots/',  // Skip validation for image upload endpoints
        ];

        $path = $request->path();
        
        foreach ($skipPaths as $skipPath) {
            if (str_starts_with($path, $skipPath)) {
                return true;
            }
        }

        return false;
    }

    /**
     * Check for dangerous patterns in request data
     */
    protected function containsDangerousPatterns(Request $request): bool
    {
        $requestData = json_encode($request->all());
        $url = $request->fullUrl();
        
        // Filter out legitimate headers to avoid false positives
        $dangerousHeaders = $this->filterDangerousHeaders($request->headers->all());
        $headers = json_encode($dangerousHeaders);

        foreach ($this->dangerousPatterns as $category => $patterns) {
            foreach ($patterns as $pattern) {
                if (preg_match($pattern, $requestData) || 
                    preg_match($pattern, $url) || 
                    preg_match($pattern, $headers)) {
                    
                    Log::alert('Dangerous pattern detected', [
                        'category' => $category,
                        'pattern' => $pattern,
                        'ip' => $request->ip(),
                        'user_agent' => $request->userAgent(),
                        'url' => $url,
                        'data' => $requestData,
                        'timestamp' => now()->toDateTimeString()
                    ]);
                    
                    return true;
                }
            }
        }

        return false;
    }

    /**
     * Filter out legitimate headers that might contain false positive patterns
     */
    protected function filterDangerousHeaders(array $headers): array
    {
        // Headers that are safe to ignore for security scanning
        $safeHeaders = [
            'user-agent',
            'accept', 
            'accept-language',
            'accept-encoding',
            'connection',
            'upgrade-insecure-requests',
            'sec-fetch-dest',
            'sec-fetch-mode',
            'sec-fetch-site',
            'sec-ch-ua',
            'sec-ch-ua-mobile',
            'sec-ch-ua-platform',
            'cache-control',
            'pragma',
            'expires'
        ];

        $filtered = [];
        foreach ($headers as $key => $value) {
            $lowerKey = strtolower($key);
            if (!in_array($lowerKey, $safeHeaders)) {
                $filtered[$key] = $value;
            }
        }

        return $filtered;
    }

    /**
     * Check if request exceeds size limits
     */
    protected function exceedsRequestSizeLimit(Request $request): bool
    {
        $maxSize = 1024 * 1024; // 1MB default
        $contentLength = $request->header('Content-Length', 0);
        
        return $contentLength > $maxSize;
    }

    /**
     * Validate request against endpoint-specific rules
     */
    protected function validateEndpoint(Request $request): ?array
    {
        $path = $request->path();
        $rules = $this->validationRules[$path] ?? [];

        if (empty($rules)) {
            // Apply generic validation for unknown endpoints
            $rules = $this->getGenericValidationRules($request);
        }

        if (empty($rules)) {
            return null;
        }

        $validator = Validator::make($request->all(), $rules);

        if ($validator->fails()) {
            return $validator->errors()->toArray();
        }

        return null;
    }

    /**
     * Get generic validation rules based on request patterns
     */
    protected function getGenericValidationRules(Request $request): array
    {
        $rules = [];
        $data = $request->all();

        foreach ($data as $key => $value) {
            switch ($key) {
                case 'id':
                case strpos($key, '_id') !== false:
                    $rules[$key] = 'integer|min:1|max:999999999';
                    break;
                case 'email':
                    $rules[$key] = 'email|max:255';
                    break;
                case 'phone':
                    $rules[$key] = 'string|max:20|regex:/^[\+\d\s\-\(\)]+$/';
                    break;
                case 'password':
                    $rules[$key] = 'string|min:8|max:255';
                    break;
                case 'name':
                case strpos($key, '_name') !== false:
                    $rules[$key] = 'string|max:255|regex:/^[a-zA-Z\s\-\.]+$/';
                    break;
                case 'search':
                case 'query':
                case 'q':
                    $rules[$key] = 'string|max:255|regex:/^[a-zA-Z0-9\s\-\_\.]+$/';
                    break;
                case 'page':
                    $rules[$key] = 'integer|min:1|max:1000';
                    break;
                case 'per_page':
                case 'limit':
                    $rules[$key] = 'integer|min:1|max:100';
                    break;
                default:
                    if (is_string($value)) {
                        $rules[$key] = 'string|max:1000';
                    } elseif (is_numeric($value)) {
                        $rules[$key] = 'numeric';
                    }
                    break;
            }
        }

        return $rules;
    }

    /**
     * Sanitize request data
     */
    protected function sanitizeRequestData(Request $request): void
    {
        $data = $request->all();
        $sanitized = $this->recursiveSanitize($data);
        $request->replace($sanitized);
    }

    /**
     * Recursively sanitize data
     */
    protected function recursiveSanitize($data): array
    {
        if (!is_array($data)) {
            return $data;
        }

        $sanitized = [];
        
        foreach ($data as $key => $value) {
            if (is_array($value)) {
                $sanitized[$key] = $this->recursiveSanitize($value);
            } elseif (is_string($value)) {
                $sanitized[$key] = $this->sanitizeString($value);
            } else {
                $sanitized[$key] = $value;
            }
        }

        return $sanitized;
    }

    /**
     * Sanitize individual string values
     */
    protected function sanitizeString(string $value): string
    {
        // Remove null bytes
        $value = str_replace("\0", '', $value);
        
        // Trim whitespace
        $value = trim($value);
        
        // Remove control characters except newlines and tabs
        $value = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/', '', $value);
        
        // Convert HTML entities for output safety
        $value = htmlspecialchars($value, ENT_QUOTES | ENT_HTML5, 'UTF-8');
        
        return $value;
    }

    /**
     * Add security headers to response
     */
    protected function addSecurityHeaders(Response $response): Response
    {
        $response->headers->set('X-Content-Type-Options', 'nosniff');
        $response->headers->set('X-Frame-Options', 'DENY');
        $response->headers->set('X-XSS-Protection', '1; mode=block');
        
        return $response;
    }

    /**
     * Log security threat
     */
    protected function logSecurityThreat(Request $request, string $threatType): void
    {
        Log::alert('Security threat detected', [
            'threat_type' => $threatType,
            'ip' => $request->ip(),
            'user_agent' => $request->userAgent(),
            'url' => $request->fullUrl(),
            'method' => $request->method(),
            'data' => $request->all(),
            'user_id' => $request->user()?->id,
            'timestamp' => now()->toDateTimeString()
        ]);
    }

    /**
     * Log validation failure
     */
    protected function logValidationFailure(Request $request, array $errors): void
    {
        Log::info('Input validation failed', [
            'ip' => $request->ip(),
            'url' => $request->fullUrl(),
            'method' => $request->method(),
            'errors' => $errors,
            'user_id' => $request->user()?->id,
            'timestamp' => now()->toDateTimeString()
        ]);
    }

    /**
     * Create security response
     */
    protected function createSecurityResponse(string $message, int $status): Response
    {
        return response()->json([
            'error' => 'Security Violation',
            'message' => $message,
            'status' => $status,
            'timestamp' => now()->toDateTimeString()
        ], $status);
    }
}