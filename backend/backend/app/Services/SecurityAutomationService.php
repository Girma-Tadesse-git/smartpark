<?php

namespace App\Services;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\DB;
use App\Models\User;
use Laravel\Sanctum\PersonalAccessToken;
use Carbon\Carbon;

class SecurityAutomationService
{
    /**
     * Automation configuration
     */
    protected $config = [
        'enabled' => true,
        'incident_response' => [
            'auto_containment' => true,
            'auto_investigation' => true,
            'auto_remediation' => false, // Requires manual approval
            'notification_channels' => ['log', 'email'],
        ],
        'thresholds' => [
            'critical' => 9,
            'high' => 7,
            'medium' => 5,
            'low' => 3,
        ]
    ];

    /**
     * Automated incident response workflows
     */
    protected $responseWorkflows = [
        'brute_force_attack' => [
            'containment' => ['block_ip', 'invalidate_tokens'],
            'investigation' => ['analyze_patterns', 'check_success_rate'],
            'remediation' => ['extend_block', 'notify_user'],
            'recovery' => ['monitor_activity']
        ],
        'credential_stuffing' => [
            'containment' => ['rate_limit_ip', 'require_captcha'],
            'investigation' => ['analyze_user_list', 'check_data_breach'],
            'remediation' => ['force_password_reset', 'notify_affected_users'],
            'recovery' => ['implement_additional_controls']
        ],
        'account_takeover' => [
            'containment' => ['lock_account', 'invalidate_all_tokens'],
            'investigation' => ['analyze_access_patterns', 'check_data_access'],
            'remediation' => ['reset_credentials', 'review_permissions'],
            'recovery' => ['restore_account', 'monitor_closely']
        ],
        'data_exfiltration' => [
            'containment' => ['block_user', 'revoke_api_access'],
            'investigation' => ['audit_data_access', 'check_download_volumes'],
            'remediation' => ['alert_data_owners', 'legal_notification'],
            'recovery' => ['implement_dlp_controls']
        ],
        'privilege_escalation' => [
            'containment' => ['revoke_privileges', 'block_account'],
            'investigation' => ['audit_permission_changes', 'check_admin_actions'],
            'remediation' => ['review_role_assignments', 'strengthen_controls'],
            'recovery' => ['restore_minimal_access']
        ]
    ];

    /**
     * Execute automated incident response
     */
    public function executeIncidentResponse(array $threatAnalysis): array
    {
        if (!$this->config['enabled'] || !$threatAnalysis['threat_detected']) {
            return ['response_executed' => false, 'reason' => 'No threats or automation disabled'];
        }

        $incident = $this->createIncident($threatAnalysis);
        $responses = [];

        foreach ($threatAnalysis['threats'] as $threat) {
            $workflow = $this->responseWorkflows[$threat['type']] ?? null;
            if (!$workflow) {
                continue;
            }

            $response = $this->executeWorkflow($threat, $workflow, $incident);
            $responses[] = $response;
        }

        $this->updateIncidentStatus($incident['id'], 'responded');
        $this->notifySecurityTeam($incident, $responses);

        return [
            'response_executed' => true,
            'incident_id' => $incident['id'],
            'responses' => $responses,
            'workflow_count' => count($responses)
        ];
    }

    /**
     * Create security incident record
     */
    protected function createIncident(array $threatAnalysis): array
    {
        $incident = [
            'id' => uniqid('INC_', true),
            'timestamp' => now()->toDateTimeString(),
            'severity' => $this->determineSeverity($threatAnalysis['risk_score']),
            'status' => 'detected',
            'source_ip' => $threatAnalysis['ip'],
            'user_id' => $threatAnalysis['user_id'] ?? null,
            'endpoint' => $threatAnalysis['endpoint'],
            'threat_types' => array_column($threatAnalysis['threats'], 'type'),
            'risk_score' => $threatAnalysis['risk_score'],
            'raw_analysis' => $threatAnalysis,
            'automated_response' => true
        ];

        // Store incident in cache for 30 days
        Cache::put("security_incident:{$incident['id']}", $incident, 86400 * 30);

        Log::alert('Security incident created', $incident);

        return $incident;
    }

    /**
     * Execute security response workflow
     */
    protected function executeWorkflow(array $threat, array $workflow, array $incident): array
    {
        $response = [
            'threat_type' => $threat['type'],
            'workflow_id' => uniqid('WF_', true),
            'incident_id' => $incident['id'],
            'timestamp' => now()->toDateTimeString(),
            'steps_executed' => [],
            'success' => true,
            'errors' => []
        ];

        // Execute containment phase
        if ($this->config['incident_response']['auto_containment']) {
            $containmentResult = $this->executeContainment($workflow['containment'], $incident, $threat);
            $response['steps_executed']['containment'] = $containmentResult;
            if (!$containmentResult['success']) {
                $response['success'] = false;
                $response['errors'] = array_merge($response['errors'], $containmentResult['errors']);
            }
        }

        // Execute investigation phase
        if ($this->config['incident_response']['auto_investigation']) {
            $investigationResult = $this->executeInvestigation($workflow['investigation'], $incident, $threat);
            $response['steps_executed']['investigation'] = $investigationResult;
            if (!$investigationResult['success']) {
                $response['errors'] = array_merge($response['errors'], $investigationResult['errors']);
            }
        }

        // Execute remediation phase (if enabled)
        if ($this->config['incident_response']['auto_remediation']) {
            $remediationResult = $this->executeRemediation($workflow['remediation'], $incident, $threat);
            $response['steps_executed']['remediation'] = $remediationResult;
            if (!$remediationResult['success']) {
                $response['errors'] = array_merge($response['errors'], $remediationResult['errors']);
            }
        }

        // Schedule recovery phase
        $this->scheduleRecovery($workflow['recovery'], $incident, $threat);

        Log::info('Security workflow executed', $response);

        return $response;
    }

    /**
     * Execute containment actions
     */
    protected function executeContainment(array $actions, array $incident, array $threat): array
    {
        $result = [
            'phase' => 'containment',
            'actions' => [],
            'success' => true,
            'errors' => []
        ];

        foreach ($actions as $action) {
            try {
                $actionResult = $this->executeContainmentAction($action, $incident, $threat);
                $result['actions'][$action] = $actionResult;
                
                if (!$actionResult['success']) {
                    $result['success'] = false;
                    $result['errors'][] = $actionResult['error'];
                }
            } catch (\Exception $e) {
                $result['success'] = false;
                $result['errors'][] = "Failed to execute {$action}: " . $e->getMessage();
                $result['actions'][$action] = ['success' => false, 'error' => $e->getMessage()];
            }
        }

        return $result;
    }

    /**
     * Execute specific containment action
     */
    protected function executeContainmentAction(string $action, array $incident, array $threat): array
    {
        switch ($action) {
            case 'block_ip':
                return $this->blockIP($incident['source_ip'], $threat['type'], 3600);
            
            case 'invalidate_tokens':
                return $this->invalidateUserTokens($incident['user_id']);
            
            case 'rate_limit_ip':
                return $this->applyRateLimit($incident['source_ip'], 300);
            
            case 'require_captcha':
                return $this->requireCaptcha($incident['source_ip'], 1800);
            
            case 'lock_account':
                return $this->lockUserAccount($incident['user_id']);
            
            case 'invalidate_all_tokens':
                return $this->invalidateAllUserTokens($incident['user_id']);
            
            case 'block_user':
                return $this->blockUser($incident['user_id'], 'security_incident');
            
            case 'revoke_api_access':
                return $this->revokeAPIAccess($incident['user_id']);
            
            case 'revoke_privileges':
                return $this->revokePrivileges($incident['user_id']);
            
            case 'block_account':
                return $this->blockUserAccount($incident['user_id']);
            
            default:
                return ['success' => false, 'error' => "Unknown containment action: {$action}"];
        }
    }

    /**
     * Execute investigation phase
     */
    protected function executeInvestigation(array $actions, array $incident, array $threat): array
    {
        $result = [
            'phase' => 'investigation',
            'findings' => [],
            'success' => true,
            'errors' => []
        ];

        foreach ($actions as $action) {
            try {
                $finding = $this->executeInvestigationAction($action, $incident, $threat);
                $result['findings'][$action] = $finding;
            } catch (\Exception $e) {
                $result['success'] = false;
                $result['errors'][] = "Investigation action {$action} failed: " . $e->getMessage();
            }
        }

        return $result;
    }

    /**
     * Execute specific investigation action
     */
    protected function executeInvestigationAction(string $action, array $incident, array $threat): array
    {
        switch ($action) {
            case 'analyze_patterns':
                return $this->analyzeAttackPatterns($incident['source_ip']);
            
            case 'check_success_rate':
                return $this->checkAuthenticationSuccessRate($incident['source_ip']);
            
            case 'analyze_user_list':
                return $this->analyzeTargetedUsers($incident['source_ip']);
            
            case 'check_data_breach':
                return $this->checkForDataBreach($incident);
            
            case 'analyze_access_patterns':
                return $this->analyzeAccessPatterns($incident['user_id']);
            
            case 'check_data_access':
                return $this->checkDataAccessVolume($incident['user_id']);
            
            case 'audit_data_access':
                return $this->auditDataAccess($incident['user_id']);
            
            case 'check_download_volumes':
                return $this->checkDownloadVolumes($incident['user_id']);
            
            case 'audit_permission_changes':
                return $this->auditPermissionChanges($incident['user_id']);
            
            case 'check_admin_actions':
                return $this->checkAdminActions($incident['user_id']);
            
            default:
                return ['success' => false, 'error' => "Unknown investigation action: {$action}"];
        }
    }

    /**
     * Execute remediation phase
     */
    protected function executeRemediation(array $actions, array $incident, array $threat): array
    {
        $result = [
            'phase' => 'remediation',
            'actions' => [],
            'success' => true,
            'errors' => []
        ];

        foreach ($actions as $action) {
            try {
                $actionResult = $this->executeRemediationAction($action, $incident, $threat);
                $result['actions'][$action] = $actionResult;
            } catch (\Exception $e) {
                $result['success'] = false;
                $result['errors'][] = "Remediation action {$action} failed: " . $e->getMessage();
            }
        }

        return $result;
    }

    /**
     * Schedule recovery actions
     */
    protected function scheduleRecovery(array $actions, array $incident, array $threat): void
    {
        $recoveryData = [
            'incident_id' => $incident['id'],
            'actions' => $actions,
            'scheduled_for' => now()->addHours(24)->toDateTimeString(),
            'threat_type' => $threat['type']
        ];

        Cache::put("recovery_scheduled:{$incident['id']}", $recoveryData, 86400 * 7);

        Log::info('Recovery actions scheduled', $recoveryData);
    }

    /**
     * Containment action implementations
     */
    
    protected function blockIP(string $ip, string $reason, int $duration): array
    {
        $blockKey = "blocked_ip:{$ip}";
        $blockData = [
            'reason' => $reason,
            'blocked_at' => now()->toDateTimeString(),
            'expires_at' => now()->addSeconds($duration)->toDateTimeString(),
            'auto_blocked' => true,
            'incident_response' => true
        ];
        
        Cache::put($blockKey, $blockData, $duration);
        
        return ['success' => true, 'action' => 'IP blocked', 'duration' => $duration];
    }

    protected function invalidateUserTokens(?int $userId): array
    {
        if (!$userId) {
            return ['success' => false, 'error' => 'No user ID provided'];
        }

        $tokensDeleted = PersonalAccessToken::where('tokenable_id', $userId)
            ->where('tokenable_type', 'App\\Models\\User')
            ->delete();

        return ['success' => true, 'action' => 'Tokens invalidated', 'count' => $tokensDeleted];
    }

    protected function applyRateLimit(string $ip, int $duration): array
    {
        $rateLimitKey = "emergency_rate_limit:{$ip}";
        Cache::put($rateLimitKey, 5, $duration); // Very restrictive limit
        
        return ['success' => true, 'action' => 'Rate limit applied', 'duration' => $duration];
    }

    protected function requireCaptcha(string $ip, int $duration): array
    {
        $captchaKey = "require_captcha:{$ip}";
        Cache::put($captchaKey, true, $duration);
        
        return ['success' => true, 'action' => 'CAPTCHA required', 'duration' => $duration];
    }

    protected function lockUserAccount(?int $userId): array
    {
        if (!$userId) {
            return ['success' => false, 'error' => 'No user ID provided'];
        }

        $user = User::find($userId);
        if (!$user) {
            return ['success' => false, 'error' => 'User not found'];
        }

        $user->status = 'locked';
        $user->save();

        return ['success' => true, 'action' => 'Account locked', 'user_id' => $userId];
    }

    protected function invalidateAllUserTokens(?int $userId): array
    {
        if (!$userId) {
            return ['success' => false, 'error' => 'No user ID provided'];
        }

        $tokensDeleted = PersonalAccessToken::where('tokenable_id', $userId)->delete();
        
        return ['success' => true, 'action' => 'All tokens invalidated', 'count' => $tokensDeleted];
    }

    protected function blockUser(?int $userId, string $reason): array
    {
        if (!$userId) {
            return ['success' => false, 'error' => 'No user ID provided'];
        }

        $blockKey = "blocked_user:{$userId}";
        $blockData = [
            'reason' => $reason,
            'blocked_at' => now()->toDateTimeString(),
            'incident_response' => true
        ];
        
        Cache::put($blockKey, $blockData, 86400); // 24 hours
        
        return ['success' => true, 'action' => 'User blocked', 'user_id' => $userId];
    }

    protected function revokeAPIAccess(?int $userId): array
    {
        if (!$userId) {
            return ['success' => false, 'error' => 'No user ID provided'];
        }

        // Revoke all API tokens
        $tokensDeleted = PersonalAccessToken::where('tokenable_id', $userId)->delete();
        
        // Block future API access
        $apiBlockKey = "api_blocked:{$userId}";
        Cache::put($apiBlockKey, true, 86400);
        
        return ['success' => true, 'action' => 'API access revoked', 'tokens_deleted' => $tokensDeleted];
    }

    protected function revokePrivileges(?int $userId): array
    {
        if (!$userId) {
            return ['success' => false, 'error' => 'No user ID provided'];
        }

        $user = User::find($userId);
        if (!$user) {
            return ['success' => false, 'error' => 'User not found'];
        }

        $originalRole = $user->role;
        $user->role = 'suspended';
        $user->save();

        return ['success' => true, 'action' => 'Privileges revoked', 'original_role' => $originalRole];
    }

    protected function blockUserAccount(?int $userId): array
    {
        return $this->lockUserAccount($userId);
    }

    /**
     * Investigation action implementations
     */
    
    protected function analyzeAttackPatterns(string $ip): array
    {
        // Analyze recent attack patterns from this IP
        $patterns = [];
        $timeWindows = [300, 900, 3600]; // 5min, 15min, 1hour
        
        foreach ($timeWindows as $window) {
            $key = "attack_pattern:{$ip}:{$window}";
            $data = Cache::get($key, []);
            $patterns["{$window}s"] = count($data);
        }

        return ['patterns' => $patterns, 'ip' => $ip];
    }

    protected function checkAuthenticationSuccessRate(string $ip): array
    {
        $successKey = "auth_success:{$ip}";
        $failureKey = "auth_failure:{$ip}";
        
        $successes = Cache::get($successKey, 0);
        $failures = Cache::get($failureKey, 0);
        $total = $successes + $failures;
        
        $successRate = $total > 0 ? ($successes / $total) * 100 : 0;
        
        return [
            'success_rate' => $successRate,
            'total_attempts' => $total,
            'successes' => $successes,
            'failures' => $failures
        ];
    }

    protected function analyzeTargetedUsers(string $ip): array
    {
        $targetedUsersKey = "targeted_users:{$ip}";
        $targetedUsers = Cache::get($targetedUsersKey, []);
        
        return [
            'unique_users_targeted' => count($targetedUsers),
            'users' => array_slice($targetedUsers, 0, 10), // First 10 users
            'pattern' => count($targetedUsers) > 5 ? 'credential_stuffing' : 'targeted_attack'
        ];
    }

    protected function checkForDataBreach(array $incident): array
    {
        // Check if this incident might be related to a known data breach
        $suspiciousIndicators = 0;
        $indicators = [];
        
        if (count($incident['threat_types']) > 1) {
            $suspiciousIndicators++;
            $indicators[] = 'multiple_threat_types';
        }
        
        if ($incident['risk_score'] > 8) {
            $suspiciousIndicators++;
            $indicators[] = 'high_risk_score';
        }
        
        return [
            'breach_likelihood' => $suspiciousIndicators > 1 ? 'high' : 'low',
            'indicators' => $indicators,
            'recommendation' => $suspiciousIndicators > 1 ? 'investigate_data_breach' : 'monitor_closely'
        ];
    }

    protected function analyzeAccessPatterns(?int $userId): array
    {
        if (!$userId) {
            return ['error' => 'No user ID provided'];
        }

        $accessKey = "user_access_pattern:{$userId}";
        $accessHistory = Cache::get($accessKey, []);
        
        return [
            'recent_access_count' => count($accessHistory),
            'unusual_times' => $this->findUnusualAccessTimes($accessHistory),
            'endpoint_diversity' => $this->calculateEndpointDiversity($accessHistory)
        ];
    }

    protected function checkDataAccessVolume(?int $userId): array
    {
        if (!$userId) {
            return ['error' => 'No user ID provided'];
        }

        $accessVolumeKey = "data_access_volume:{$userId}";
        $volume = Cache::get($accessVolumeKey, 0);
        
        $user = User::find($userId);
        $baselineVolume = $this->getUserBaselineDataAccess($userId);
        
        return [
            'current_volume' => $volume,
            'baseline_volume' => $baselineVolume,
            'anomaly_factor' => $baselineVolume > 0 ? $volume / $baselineVolume : 1,
            'user_role' => $user ? $user->role : 'unknown'
        ];
    }

    protected function auditDataAccess(?int $userId): array
    {
        // In a real implementation, this would query audit logs
        return [
            'audit_status' => 'initiated',
            'user_id' => $userId,
            'audit_id' => uniqid('AUDIT_', true),
            'estimated_completion' => now()->addMinutes(30)->toDateTimeString()
        ];
    }

    protected function checkDownloadVolumes(?int $userId): array
    {
        if (!$userId) {
            return ['error' => 'No user ID provided'];
        }

        $downloadKey = "download_volume:{$userId}";
        $downloads = Cache::get($downloadKey, []);
        
        return [
            'download_count' => count($downloads),
            'total_size' => array_sum(array_column($downloads, 'size')),
            'file_types' => array_count_values(array_column($downloads, 'type'))
        ];
    }

    protected function auditPermissionChanges(?int $userId): array
    {
        // Check for recent permission or role changes
        return [
            'audit_status' => 'initiated',
            'user_id' => $userId,
            'changes_found' => 0, // Would be populated from audit log
            'last_change' => null
        ];
    }

    protected function checkAdminActions(?int $userId): array
    {
        if (!$userId) {
            return ['error' => 'No user ID provided'];
        }

        $adminActionsKey = "admin_actions:{$userId}";
        $actions = Cache::get($adminActionsKey, []);
        
        return [
            'recent_admin_actions' => count($actions),
            'action_types' => array_count_values(array_column($actions, 'type')),
            'risk_level' => count($actions) > 10 ? 'high' : 'normal'
        ];
    }

    /**
     * Helper methods
     */
    
    protected function determineSeverity(int $riskScore): string
    {
        if ($riskScore >= $this->config['thresholds']['critical']) return 'critical';
        if ($riskScore >= $this->config['thresholds']['high']) return 'high';
        if ($riskScore >= $this->config['thresholds']['medium']) return 'medium';
        return 'low';
    }

    protected function updateIncidentStatus(string $incidentId, string $status): void
    {
        $incident = Cache::get("security_incident:{$incidentId}");
        if ($incident) {
            $incident['status'] = $status;
            $incident['updated_at'] = now()->toDateTimeString();
            Cache::put("security_incident:{$incidentId}", $incident, 86400 * 30);
        }
    }

    protected function notifySecurityTeam(array $incident, array $responses): void
    {
        $notification = [
            'incident' => $incident,
            'responses' => $responses,
            'timestamp' => now()->toDateTimeString()
        ];

        Log::alert('Security team notification', $notification);

        // In production, send email/Slack notifications
        if (in_array('email', $this->config['incident_response']['notification_channels'])) {
            // $this->sendEmailNotification($notification);
        }
    }

    protected function findUnusualAccessTimes(array $accessHistory): array
    {
        $unusualTimes = [];
        foreach ($accessHistory as $access) {
            $hour = Carbon::parse($access['timestamp'])->hour;
            if ($hour < 6 || $hour > 22) { // Outside business hours
                $unusualTimes[] = $access['timestamp'];
            }
        }
        return $unusualTimes;
    }

    protected function calculateEndpointDiversity(array $accessHistory): float
    {
        $endpoints = array_column($accessHistory, 'endpoint');
        $uniqueEndpoints = array_unique($endpoints);
        
        return count($accessHistory) > 0 ? count($uniqueEndpoints) / count($accessHistory) : 0;
    }

    protected function getUserBaselineDataAccess(int $userId): int
    {
        $baselineKey = "user_baseline_data:{$userId}";
        return Cache::get($baselineKey, 100); // Default baseline
    }

    protected function executeRemediationAction(string $action, array $incident, array $threat): array
    {
        // Implement remediation actions
        return ['success' => true, 'action' => $action, 'executed_at' => now()->toDateTimeString()];
    }
}