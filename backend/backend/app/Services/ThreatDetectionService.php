<?php

namespace App\Services;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\DB;
use Illuminate\Http\Request;
use Carbon\Carbon;

class ThreatDetectionService
{
    /**
     * Threat detection configuration
     */
    protected $config = [
        'enabled' => true,
        'detection_window' => 300, // 5 minutes
        'anomaly_threshold' => 0.7, // 70% deviation threshold
        'learning_period' => 86400, // 24 hours for baseline learning
        'auto_response' => true,
    ];

    /**
     * Threat patterns and their risk scores
     */
    protected $threatPatterns = [
        'brute_force' => [
            'pattern' => 'multiple_failed_auth',
            'threshold' => 5,
            'window' => 300,
            'risk_score' => 8,
            'response' => 'block_ip'
        ],
        'credential_stuffing' => [
            'pattern' => 'multiple_users_same_ip',
            'threshold' => 10,
            'window' => 600,
            'risk_score' => 7,
            'response' => 'rate_limit'
        ],
        'account_takeover' => [
            'pattern' => 'location_anomaly',
            'threshold' => 1,
            'window' => 3600,
            'risk_score' => 9,
            'response' => 'require_mfa'
        ],
        'bot_activity' => [
            'pattern' => 'rapid_requests',
            'threshold' => 100,
            'window' => 60,
            'risk_score' => 6,
            'response' => 'captcha'
        ],
        'data_exfiltration' => [
            'pattern' => 'large_data_access',
            'threshold' => 1000,
            'window' => 3600,
            'risk_score' => 10,
            'response' => 'alert_admin'
        ],
        'privilege_escalation' => [
            'pattern' => 'unauthorized_admin_access',
            'threshold' => 1,
            'window' => 300,
            'risk_score' => 10,
            'response' => 'immediate_block'
        ]
    ];

    /**
     * Analyze request for potential threats
     */
    public function analyzeRequest(Request $request): array
    {
        if (!$this->config['enabled']) {
            return ['threat_detected' => false];
        }

        $analysis = [
            'timestamp' => now()->toDateTimeString(),
            'ip' => $request->ip(),
            'user_agent' => $request->userAgent(),
            'user_id' => $request->user()?->id,
            'endpoint' => $request->path(),
            'method' => $request->method(),
            'threats' => []
        ];

        // Run all threat detection algorithms
        foreach ($this->threatPatterns as $threatType => $config) {
            $threatResult = $this->detectThreat($threatType, $config, $request, $analysis);
            if ($threatResult['detected']) {
                $analysis['threats'][] = $threatResult;
            }
        }

        // Behavioral anomaly detection
        $anomalyResult = $this->detectBehavioralAnomalies($request, $analysis);
        if ($anomalyResult['detected']) {
            $analysis['threats'][] = $anomalyResult;
        }

        // Machine learning based detection
        $mlResult = $this->machineLearningDetection($request, $analysis);
        if ($mlResult['detected']) {
            $analysis['threats'][] = $mlResult;
        }

        $analysis['threat_detected'] = !empty($analysis['threats']);
        $analysis['risk_score'] = $this->calculateOverallRiskScore($analysis['threats']);

        // Execute automated responses if threats detected
        if ($analysis['threat_detected'] && $this->config['auto_response']) {
            $this->executeAutomatedResponse($analysis);
        }

        // Log threat analysis
        $this->logThreatAnalysis($analysis);

        return $analysis;
    }

    /**
     * Detect specific threat patterns
     */
    protected function detectThreat(string $threatType, array $config, Request $request, array $context): array
    {
        $result = [
            'type' => $threatType,
            'detected' => false,
            'confidence' => 0.0,
            'evidence' => [],
            'risk_score' => $config['risk_score']
        ];

        switch ($config['pattern']) {
            case 'multiple_failed_auth':
                $result = $this->detectBruteForce($request, $config, $result);
                break;
            case 'multiple_users_same_ip':
                $result = $this->detectCredentialStuffing($request, $config, $result);
                break;
            case 'location_anomaly':
                $result = $this->detectLocationAnomaly($request, $config, $result);
                break;
            case 'rapid_requests':
                $result = $this->detectRapidRequests($request, $config, $result);
                break;
            case 'large_data_access':
                $result = $this->detectDataExfiltration($request, $config, $result);
                break;
            case 'unauthorized_admin_access':
                $result = $this->detectPrivilegeEscalation($request, $config, $result);
                break;
        }

        return $result;
    }

    /**
     * Detect brute force attacks
     */
    protected function detectBruteForce(Request $request, array $config, array $result): array
    {
        if (!$request->is('api/login')) {
            return $result;
        }

        $ip = $request->ip();
        $email = $request->input('email', '');
        $window = $config['window'];
        
        // Count failed attempts in time window
        $failedAttempts = 0;
        $keyPattern = "auth_attempts:{$ip}:";
        
        // Get all cache keys matching pattern (database cache compatible)
        for ($i = 0; $i < 100; $i++) { // Check last 100 possible keys
            $key = $keyPattern . (time() - $i);
            $attempts = Cache::get($key, 0);
            if ($attempts > 0) {
                $failedAttempts += $attempts;
            }
        }

        if ($failedAttempts >= $config['threshold']) {
            $result['detected'] = true;
            $result['confidence'] = min(1.0, $failedAttempts / $config['threshold']);
            $result['evidence'] = [
                'failed_attempts' => $failedAttempts,
                'threshold' => $config['threshold'],
                'window_seconds' => $window,
                'target_email' => $email
            ];
        }

        return $result;
    }

    /**
     * Detect credential stuffing attacks
     */
    protected function detectCredentialStuffing(Request $request, array $config, array $result): array
    {
        if (!$request->is('api/login')) {
            return $result;
        }

        $ip = $request->ip();
        $window = $config['window'];
        
        // Count unique emails attempted from this IP
        $cacheKey = "credential_stuffing:{$ip}";
        $attempts = Cache::get($cacheKey, []);
        $email = $request->input('email', '');
        
        if ($email && !in_array($email, $attempts)) {
            $attempts[] = $email;
            Cache::put($cacheKey, $attempts, $window);
        }

        $uniqueEmails = count($attempts);
        
        if ($uniqueEmails >= $config['threshold']) {
            $result['detected'] = true;
            $result['confidence'] = min(1.0, $uniqueEmails / $config['threshold']);
            $result['evidence'] = [
                'unique_emails_attempted' => $uniqueEmails,
                'threshold' => $config['threshold'],
                'window_seconds' => $window,
                'ip_address' => $ip
            ];
        }

        return $result;
    }

    /**
     * Detect location anomalies
     */
    protected function detectLocationAnomaly(Request $request, array $config, array $result): array
    {
        $user = $request->user();
        if (!$user) {
            return $result;
        }

        $currentIp = $request->ip();
        $userId = $user->id;
        
        // Get user's recent IP addresses
        $recentIpsKey = "user_locations:{$userId}";
        $recentIps = Cache::get($recentIpsKey, []);
        
        // Simple IP-based location check (in production, use GeoIP service)
        $isAnomalousLocation = $this->isAnomalousLocation($currentIp, $recentIps);
        
        if ($isAnomalousLocation) {
            $result['detected'] = true;
            $result['confidence'] = 0.8;
            $result['evidence'] = [
                'current_ip' => $currentIp,
                'recent_ips' => $recentIps,
                'user_id' => $userId,
                'anomaly_type' => 'location_change'
            ];
        }

        // Update recent IPs
        if (!in_array($currentIp, $recentIps)) {
            $recentIps[] = $currentIp;
            // Keep only last 5 IPs
            $recentIps = array_slice($recentIps, -5);
            Cache::put($recentIpsKey, $recentIps, 86400 * 7); // 7 days
        }

        return $result;
    }

    /**
     * Detect rapid request patterns (bot activity)
     */
    protected function detectRapidRequests(Request $request, array $config, array $result): array
    {
        $ip = $request->ip();
        $window = $config['window'];
        
        // Count requests in time window
        $requestKey = "rapid_requests:{$ip}";
        $requests = Cache::get($requestKey, 0);
        $requests++;
        Cache::put($requestKey, $requests, $window);

        if ($requests >= $config['threshold']) {
            $result['detected'] = true;
            $result['confidence'] = min(1.0, $requests / $config['threshold']);
            $result['evidence'] = [
                'requests_count' => $requests,
                'threshold' => $config['threshold'],
                'window_seconds' => $window,
                'ip_address' => $ip
            ];
        }

        return $result;
    }

    /**
     * Detect potential data exfiltration
     */
    protected function detectDataExfiltration(Request $request, array $config, array $result): array
    {
        $user = $request->user();
        if (!$user) {
            return $result;
        }

        // Check for large data access patterns
        $userId = $user->id;
        $endpoint = $request->path();
        
        // Track data access volume
        $accessKey = "data_access:{$userId}";
        $accessCount = Cache::get($accessKey, 0);
        
        // Increment based on endpoint type
        $dataWeight = $this->getEndpointDataWeight($endpoint);
        $accessCount += $dataWeight;
        Cache::put($accessKey, $accessCount, $config['window']);

        if ($accessCount >= $config['threshold']) {
            $result['detected'] = true;
            $result['confidence'] = min(1.0, $accessCount / $config['threshold']);
            $result['evidence'] = [
                'data_access_volume' => $accessCount,
                'threshold' => $config['threshold'],
                'endpoint' => $endpoint,
                'user_id' => $userId
            ];
        }

        return $result;
    }

    /**
     * Detect privilege escalation attempts
     */
    protected function detectPrivilegeEscalation(Request $request, array $config, array $result): array
    {
        $user = $request->user();
        if (!$user) {
            return $result;
        }

        // Check for unauthorized admin access attempts
        $userRole = $user instanceof \App\Models\User ? $user->role : 'customer';
        $endpoint = $request->path();
        
        $requiresAdmin = str_contains($endpoint, 'admin') || 
                        str_contains($endpoint, 'users') || 
                        str_contains($endpoint, 'system');
        
        if ($requiresAdmin && $userRole !== 'admin') {
            $result['detected'] = true;
            $result['confidence'] = 1.0;
            $result['evidence'] = [
                'user_role' => $userRole,
                'required_role' => 'admin',
                'endpoint' => $endpoint,
                'user_id' => $user->id
            ];
        }

        return $result;
    }

    /**
     * Detect behavioral anomalies using baseline patterns
     */
    protected function detectBehavioralAnomalies(Request $request, array $context): array
    {
        $result = [
            'type' => 'behavioral_anomaly',
            'detected' => false,
            'confidence' => 0.0,
            'evidence' => [],
            'risk_score' => 5
        ];

        $user = $request->user();
        if (!$user) {
            return $result;
        }

        $userId = $user->id;
        $currentTime = now();
        $endpoint = $request->path();

        // Get user's baseline behavior
        $baselineKey = "user_baseline:{$userId}";
        $baseline = Cache::get($baselineKey, [
            'typical_hours' => [],
            'common_endpoints' => [],
            'average_request_rate' => 0,
            'last_updated' => null
        ]);

        // Current behavior analysis
        $currentHour = $currentTime->hour;
        $anomalies = [];

        // Time-based anomaly
        if (!empty($baseline['typical_hours'])) {
            $isTypicalHour = in_array($currentHour, $baseline['typical_hours']);
            if (!$isTypicalHour) {
                $anomalies[] = 'unusual_time';
            }
        }

        // Endpoint anomaly
        if (!empty($baseline['common_endpoints'])) {
            $isCommonEndpoint = in_array($endpoint, $baseline['common_endpoints']);
            if (!$isCommonEndpoint) {
                $anomalies[] = 'unusual_endpoint';
            }
        }

        // Update baseline
        $this->updateUserBaseline($userId, $currentHour, $endpoint);

        if (!empty($anomalies)) {
            $result['detected'] = true;
            $result['confidence'] = count($anomalies) * 0.3; // Max 0.9 for 3 anomalies
            $result['evidence'] = [
                'anomalies' => $anomalies,
                'current_hour' => $currentHour,
                'current_endpoint' => $endpoint,
                'baseline_data' => $baseline
            ];
        }

        return $result;
    }

    /**
     * Machine learning based threat detection
     */
    protected function machineLearningDetection(Request $request, array $context): array
    {
        $result = [
            'type' => 'ml_anomaly',
            'detected' => false,
            'confidence' => 0.0,
            'evidence' => [],
            'risk_score' => 6
        ];

        // Simple ML-like scoring based on request features
        $features = $this->extractRequestFeatures($request);
        $anomalyScore = $this->calculateAnomalyScore($features);

        if ($anomalyScore > $this->config['anomaly_threshold']) {
            $result['detected'] = true;
            $result['confidence'] = $anomalyScore;
            $result['evidence'] = [
                'anomaly_score' => $anomalyScore,
                'threshold' => $this->config['anomaly_threshold'],
                'features' => $features
            ];
        }

        return $result;
    }

    /**
     * Execute automated threat response
     */
    protected function executeAutomatedResponse(array $analysis): void
    {
        $highestRisk = 0;
        $primaryThreat = null;

        foreach ($analysis['threats'] as $threat) {
            if ($threat['risk_score'] > $highestRisk) {
                $highestRisk = $threat['risk_score'];
                $primaryThreat = $threat;
            }
        }

        if (!$primaryThreat) {
            return;
        }

        $response = $this->threatPatterns[$primaryThreat['type']]['response'] ?? 'log_only';

        switch ($response) {
            case 'block_ip':
                $this->blockIP($analysis['ip'], $primaryThreat['type'], 3600); // 1 hour
                break;
            case 'rate_limit':
                $this->enforceRateLimit($analysis['ip'], 300); // 5 minutes
                break;
            case 'require_mfa':
                $this->requireMFA($analysis['user_id']);
                break;
            case 'captcha':
                $this->requireCaptcha($analysis['ip'], 1800); // 30 minutes
                break;
            case 'alert_admin':
                $this->alertAdministrators($analysis);
                break;
            case 'immediate_block':
                $this->blockIP($analysis['ip'], $primaryThreat['type'], 86400); // 24 hours
                break;
        }

        Log::alert('Automated threat response executed', [
            'response_type' => $response,
            'threat_type' => $primaryThreat['type'],
            'risk_score' => $highestRisk,
            'analysis' => $analysis
        ]);
    }

    /**
     * Helper methods
     */
    
    protected function calculateOverallRiskScore(array $threats): int
    {
        if (empty($threats)) {
            return 0;
        }

        $maxRisk = max(array_column($threats, 'risk_score'));
        $totalRisk = array_sum(array_column($threats, 'risk_score'));
        
        // Weighted combination of max and total risk
        return min(10, round(($maxRisk * 0.7) + (($totalRisk / count($threats)) * 0.3)));
    }

    protected function isAnomalousLocation(string $currentIp, array $recentIps): bool
    {
        // Simple IP subnet comparison (in production, use GeoIP)
        if (empty($recentIps)) {
            return false;
        }

        $currentSubnet = implode('.', array_slice(explode('.', $currentIp), 0, 2));
        
        foreach ($recentIps as $recentIp) {
            $recentSubnet = implode('.', array_slice(explode('.', $recentIp), 0, 2));
            if ($currentSubnet === $recentSubnet) {
                return false; // Same subnet, not anomalous
            }
        }

        return true; // Different subnet, potentially anomalous
    }

    protected function getEndpointDataWeight(string $endpoint): int
    {
        $weights = [
            'reports' => 100,
            'users' => 50,
            'payments' => 75,
            'reservations' => 25,
            'slots' => 10,
        ];

        foreach ($weights as $pattern => $weight) {
            if (str_contains($endpoint, $pattern)) {
                return $weight;
            }
        }

        return 1; // Default weight
    }

    protected function updateUserBaseline(int $userId, int $currentHour, string $endpoint): void
    {
        $baselineKey = "user_baseline:{$userId}";
        $baseline = Cache::get($baselineKey, [
            'typical_hours' => [],
            'common_endpoints' => [],
            'last_updated' => null
        ]);

        // Update typical hours
        if (!in_array($currentHour, $baseline['typical_hours'])) {
            $baseline['typical_hours'][] = $currentHour;
            $baseline['typical_hours'] = array_slice($baseline['typical_hours'], -8); // Keep last 8 hours
        }

        // Update common endpoints
        if (!in_array($endpoint, $baseline['common_endpoints'])) {
            $baseline['common_endpoints'][] = $endpoint;
            $baseline['common_endpoints'] = array_slice($baseline['common_endpoints'], -10); // Keep last 10 endpoints
        }

        $baseline['last_updated'] = now()->toDateTimeString();
        Cache::put($baselineKey, $baseline, 86400 * 30); // 30 days
    }

    protected function extractRequestFeatures(Request $request): array
    {
        return [
            'method' => $request->method(),
            'path_length' => strlen($request->path()),
            'query_params' => count($request->query()),
            'body_size' => strlen(json_encode($request->all())),
            'user_agent_length' => strlen($request->userAgent() ?? ''),
            'has_special_chars' => preg_match('/[<>\'";]/', json_encode($request->all())) ? 1 : 0,
            'is_evening' => now()->hour >= 18 || now()->hour <= 6 ? 1 : 0,
            'is_weekend' => now()->isWeekend() ? 1 : 0,
        ];
    }

    protected function calculateAnomalyScore(array $features): float
    {
        // Simple anomaly scoring algorithm
        $score = 0.0;
        
        // Suspicious patterns
        if ($features['path_length'] > 50) $score += 0.2;
        if ($features['body_size'] > 10000) $score += 0.3;
        if ($features['has_special_chars']) $score += 0.4;
        if ($features['is_evening']) $score += 0.1;
        if ($features['query_params'] > 5) $score += 0.2;

        return min(1.0, $score);
    }

    protected function blockIP(string $ip, string $reason, int $duration): void
    {
        $blockKey = "blocked_ip:{$ip}";
        $blockData = [
            'reason' => $reason,
            'blocked_at' => now()->toDateTimeString(),
            'expires_at' => now()->addSeconds($duration)->toDateTimeString(),
            'auto_blocked' => true
        ];
        
        Cache::put($blockKey, $blockData, $duration);
    }

    protected function enforceRateLimit(string $ip, int $duration): void
    {
        $rateLimitKey = "enhanced_rate_limit:{$ip}";
        Cache::put($rateLimitKey, 10, $duration); // Very low limit
    }

    protected function requireMFA(int $userId): void
    {
        $mfaKey = "require_mfa:{$userId}";
        Cache::put($mfaKey, true, 3600); // 1 hour
    }

    protected function requireCaptcha(string $ip, int $duration): void
    {
        $captchaKey = "require_captcha:{$ip}";
        Cache::put($captchaKey, true, $duration);
    }

    protected function alertAdministrators(array $analysis): void
    {
        // Send alert to administrators
        Log::critical('High-risk security threat detected', $analysis);
        
        // In production, send email/SMS alerts
        // $this->sendSecurityAlert($analysis);
    }

    protected function logThreatAnalysis(array $analysis): void
    {
        if ($analysis['threat_detected']) {
            Log::warning('Threat detection analysis', $analysis);
        } else {
            Log::info('Security analysis completed', [
                'ip' => $analysis['ip'],
                'endpoint' => $analysis['endpoint'],
                'risk_score' => $analysis['risk_score']
            ]);
        }
    }
}