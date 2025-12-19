<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\DB;
use App\Models\User;
use Laravel\Sanctum\PersonalAccessToken;
use Carbon\Carbon;

class SecurityMaintenanceCommand extends Command
{
    /**
     * The name and signature of the console command.
     */
    protected $signature = 'security:maintenance 
                            {--cleanup : Clean up expired tokens and cache entries}
                            {--metrics : Display security metrics}
                            {--blocked-ips : Show blocked IP addresses}
                            {--audit : Generate security audit report}
                            {--reset-violations : Reset rate limit violations}
                            {--all : Run all maintenance tasks}';

    /**
     * The console command description.
     */
    protected $description = 'Perform security maintenance tasks and generate reports';

    /**
     * Execute the console command.
     */
    public function handle()
    {
        $this->info('Smart Parking System - Security Maintenance');
        $this->info('========================================');

        if ($this->option('all')) {
            $this->runAllTasks();
        } else {
            if ($this->option('cleanup')) {
                $this->performCleanup();
            }

            if ($this->option('metrics')) {
                $this->displayMetrics();
            }

            if ($this->option('blocked-ips')) {
                $this->showBlockedIPs();
            }

            if ($this->option('audit')) {
                $this->generateAuditReport();
            }

            if ($this->option('reset-violations')) {
                $this->resetViolations();
            }

            if (!$this->hasAnyOption()) {
                $this->showUsage();
            }
        }

        return 0;
    }

    /**
     * Run all maintenance tasks
     */
    protected function runAllTasks(): void
    {
        $this->info('Running all security maintenance tasks...');
        $this->newLine();

        $this->performCleanup();
        $this->newLine();
        
        $this->displayMetrics();
        $this->newLine();
        
        $this->showBlockedIPs();
        $this->newLine();
        
        $this->generateAuditReport();
        $this->newLine();

        $this->info('All maintenance tasks completed successfully!');
    }

    /**
     * Perform security cleanup tasks
     */
    protected function performCleanup(): void
    {
        $this->info('Performing security cleanup...');

        // Clean up expired tokens
        $expiredTokens = $this->cleanupExpiredTokens();
        $this->line("- Cleaned up {$expiredTokens} expired tokens");

        // Clean up expired blacklisted tokens
        $blacklistedTokens = $this->cleanupBlacklistedTokens();
        $this->line("- Cleaned up {$blacklistedTokens} expired blacklisted tokens");

        // Clean up old security metrics
        $oldMetrics = $this->cleanupOldMetrics();
        $this->line("- Cleaned up {$oldMetrics} old metric entries");

        // Clean up expired IP blocks
        $expiredBlocks = $this->cleanupExpiredBlocks();
        $this->line("- Cleaned up {$expiredBlocks} expired IP blocks");

        // Clean up old rate limit violations
        $oldViolations = $this->cleanupOldViolations();
        $this->line("- Cleaned up {$oldViolations} old violation records");

        $this->info('Cleanup completed successfully!');
    }

    /**
     * Display security metrics
     */
    protected function displayMetrics(): void
    {
        $this->info('Security Metrics Summary');
        $this->info('=======================');

        // Get today's metrics
        $todayMetrics = Cache::get('security_metrics:' . now()->format('Y-m-d'), []);
        
        if (empty($todayMetrics)) {
            $this->warn('No security metrics available for today.');
            return;
        }

        // Display event statistics
        if (isset($todayMetrics['events'])) {
            $this->line('Event Statistics:');
            foreach ($todayMetrics['events'] as $eventType => $count) {
                $this->line("  - {$eventType}: {$count}");
            }
            $this->newLine();
        }

        // Display security level statistics
        if (isset($todayMetrics['security_levels'])) {
            $this->line('Security Level Distribution:');
            foreach ($todayMetrics['security_levels'] as $level => $count) {
                $color = $this->getSecurityLevelColor($level);
                $this->line("  - <{$color}>{$level}</{$color}>: {$count}");
            }
            $this->newLine();
        }

        // Display status code statistics
        if (isset($todayMetrics['status_categories'])) {
            $this->line('Response Status Categories:');
            foreach ($todayMetrics['status_categories'] as $category => $count) {
                $this->line("  - {$category}: {$count}");
            }
            $this->newLine();
        }

        // Display active tokens
        $activeTokens = PersonalAccessToken::where('last_used_at', '>=', now()->subDay())->count();
        $this->line("Active Tokens (24h): {$activeTokens}");

        // Display authentication attempts
        $this->displayAuthenticationStats();
    }

    /**
     * Show blocked IP addresses
     */
    protected function showBlockedIPs(): void
    {
        $this->info('Blocked IP Addresses');
        $this->info('==================');

        $blockedIPs = $this->getBlockedIPs();

        if (empty($blockedIPs)) {
            $this->line('No IP addresses are currently blocked.');
            return;
        }

        $headers = ['IP Address', 'Reason', 'Blocked At', 'Expires At'];
        $rows = [];

        foreach ($blockedIPs as $ip => $data) {
            $rows[] = [
                $ip,
                $data['reason'] ?? 'Unknown',
                $data['blocked_at'] ?? 'Unknown',
                $data['expires_at'] ?? 'Unknown'
            ];
        }

        $this->table($headers, $rows);
    }

    /**
     * Generate comprehensive security audit report
     */
    protected function generateAuditReport(): void
    {
        $this->info('Security Audit Report');
        $this->info('====================');

        // System configuration audit
        $this->auditSystemConfiguration();
        $this->newLine();

        // Token security audit
        $this->auditTokenSecurity();
        $this->newLine();

        // User account audit
        $this->auditUserAccounts();
        $this->newLine();

        // Security incidents audit
        $this->auditSecurityIncidents();
        $this->newLine();

        // Recommendations
        $this->provideSecurityRecommendations();
    }

    /**
     * Reset rate limit violations
     */
    protected function resetViolations(): void
    {
        $this->info('Resetting rate limit violations...');

        if ($this->confirm('Are you sure you want to reset all rate limit violations?')) {
            $clearedViolations = $this->clearRateLimitViolations();
            $clearedBlocks = $this->clearIPBlocks();

            $this->info("Reset {$clearedViolations} violation records");
            $this->info("Cleared {$clearedBlocks} IP blocks");
            $this->info('All violations have been reset successfully!');
        } else {
            $this->info('Operation cancelled.');
        }
    }

    /**
     * Cleanup expired tokens
     */
    protected function cleanupExpiredTokens(): int
    {
        $maxLifetime = config('security.token_security.max_lifetime', 1440);
        $expirationDate = now()->subMinutes($maxLifetime);
        
        return PersonalAccessToken::where('created_at', '<', $expirationDate)->delete();
    }

    /**
     * Cleanup blacklisted tokens
     */
    protected function cleanupBlacklistedTokens(): int
    {
        $keys = Cache::getRedis()->keys('blacklisted_token:*');
        $cleaned = 0;

        foreach ($keys as $key) {
            if (!Cache::has($key)) {
                $cleaned++;
            }
        }

        return $cleaned;
    }

    /**
     * Cleanup old security metrics
     */
    protected function cleanupOldMetrics(): int
    {
        $retentionDays = config('security.monitoring.metrics.retention_days', 30);
        $cutoffDate = now()->subDays($retentionDays);
        
        $keys = Cache::getRedis()->keys('security_metrics:*');
        $cleaned = 0;

        foreach ($keys as $key) {
            $dateStr = substr($key, strlen('security_metrics:'));
            if (Carbon::createFromFormat('Y-m-d', $dateStr)->lt($cutoffDate)) {
                Cache::forget($key);
                $cleaned++;
            }
        }

        return $cleaned;
    }

    /**
     * Cleanup expired IP blocks
     */
    protected function cleanupExpiredBlocks(): int
    {
        $keys = Cache::getRedis()->keys('blocked_ip:*');
        $cleaned = 0;

        foreach ($keys as $key) {
            if (!Cache::has($key)) {
                $cleaned++;
            }
        }

        return $cleaned;
    }

    /**
     * Cleanup old rate limit violations
     */
    protected function cleanupOldViolations(): int
    {
        $keys = Cache::getRedis()->keys('rate_limit_violations:*');
        $cleaned = 0;

        foreach ($keys as $key) {
            if (!Cache::has($key)) {
                $cleaned++;
            }
        }

        return $cleaned;
    }

    /**
     * Get blocked IP addresses
     */
    protected function getBlockedIPs(): array
    {
        $keys = Cache::getRedis()->keys('blocked_ip:*');
        $blockedIPs = [];

        foreach ($keys as $key) {
            $ip = substr($key, strlen('blocked_ip:'));
            $data = Cache::get($key);
            if ($data) {
                $blockedIPs[$ip] = $data;
            }
        }

        return $blockedIPs;
    }

    /**
     * Display authentication statistics
     */
    protected function displayAuthenticationStats(): void
    {
        $this->line('Authentication Statistics (24h):');
        
        $successfulLogins = PersonalAccessToken::where('created_at', '>=', now()->subDay())->count();
        $this->line("  - Successful logins: {$successfulLogins}");

        // Count failed attempts from cache
        $failedAttempts = 0;
        $keys = Cache::getRedis()->keys('auth_attempts:*');
        foreach ($keys as $key) {
            $attempts = Cache::get($key, 0);
            $failedAttempts += $attempts;
        }
        $this->line("  - Failed attempts: {$failedAttempts}");
    }

    /**
     * Audit system configuration
     */
    protected function auditSystemConfiguration(): void
    {
        $this->line('System Configuration Audit:');

        $config = config('security');
        
        $this->line('  Security Features Status:');
        $this->line('    - Rate Limiting: ' . ($config['rate_limiting']['enabled'] ? 'Enabled' : 'Disabled'));
        $this->line('    - Token Security: ' . ($config['token_security']['enabled'] ? 'Enabled' : 'Disabled'));
        $this->line('    - Input Validation: ' . ($config['input_validation']['enabled'] ? 'Enabled' : 'Disabled'));
        $this->line('    - File Upload Security: ' . ($config['file_upload']['enabled'] ? 'Enabled' : 'Disabled'));
        $this->line('    - Security Headers: ' . ($config['headers']['enabled'] ? 'Enabled' : 'Disabled'));
        $this->line('    - Security Monitoring: ' . ($config['monitoring']['enabled'] ? 'Enabled' : 'Disabled'));
    }

    /**
     * Audit token security
     */
    protected function auditTokenSecurity(): void
    {
        $this->line('Token Security Audit:');

        $totalTokens = PersonalAccessToken::count();
        $activeTokens = PersonalAccessToken::where('last_used_at', '>=', now()->subDay())->count();
        $staleTokens = PersonalAccessToken::where('last_used_at', '<', now()->subWeek())->count();

        $this->line("  - Total tokens: {$totalTokens}");
        $this->line("  - Active tokens (24h): {$activeTokens}");
        $this->line("  - Stale tokens (>1 week): {$staleTokens}");

        if ($staleTokens > 0) {
            $this->warn("  WARNING: {$staleTokens} stale tokens should be cleaned up");
        }
    }

    /**
     * Audit user accounts
     */
    protected function auditUserAccounts(): void
    {
        $this->line('User Account Audit:');

        $totalUsers = User::count();
        $activeUsers = User::where('status', 'active')->count();
        $inactiveUsers = User::where('status', 'inactive')->count();
        $adminUsers = User::where('role', 'admin')->count(); 
        $agentUsers = User::where('role', 'agent')->count();

        $this->line("  - Total users: {$totalUsers}");
        $this->line("  - Active users: {$activeUsers}");
        $this->line("  - Inactive users: {$inactiveUsers}");
        $this->line("  - Admin users: {$adminUsers}");
        $this->line("  - Agent users: {$agentUsers}");
    }

    /**
     * Audit security incidents
     */
    protected function auditSecurityIncidents(): void
    {
        $this->line('Security Incidents (Last 7 days):');

        $blockedIPs = count($this->getBlockedIPs());
        $this->line("  - Currently blocked IPs: {$blockedIPs}");

        // Check for recent suspicious activity in logs
        $logFile = storage_path('logs/security.log');
        if (file_exists($logFile)) {
            $recentIncidents = $this->countRecentIncidents($logFile);
            $this->line("  - Suspicious activities logged: {$recentIncidents}");
        }
    }

    /**
     * Provide security recommendations
     */
    protected function provideSecurityRecommendations(): void
    {
        $this->line('Security Recommendations:');

        $recommendations = [];

        // Check token configuration
        $tokenLifetime = config('security.token_security.max_lifetime', 1440);
        if ($tokenLifetime > 1440) {
            $recommendations[] = 'Consider reducing token lifetime for better security';
        }

        // Check stale tokens
        $staleTokens = PersonalAccessToken::where('last_used_at', '<', now()->subWeek())->count();
        if ($staleTokens > 10) {
            $recommendations[] = 'Clean up stale tokens to reduce attack surface';
        }

        // Check blocked IPs
        $blockedIPs = count($this->getBlockedIPs());
        if ($blockedIPs > 20) {
            $recommendations[] = 'Review blocked IPs list for potential false positives';
        }

        if (empty($recommendations)) {
            $this->line('  - No immediate recommendations. Security posture looks good!');
        } else {
            foreach ($recommendations as $recommendation) {
                $this->line("  - {$recommendation}");
            }
        }
    }

    /**
     * Clear rate limit violations
     */
    protected function clearRateLimitViolations(): int
    {
        $keys = Cache::getRedis()->keys('rate_limit_violations:*');
        $cleared = 0;

        foreach ($keys as $key) {
            Cache::forget($key);
            $cleared++;
        }

        return $cleared;
    }

    /**
     * Clear IP blocks
     */
    protected function clearIPBlocks(): int
    {
        $keys = Cache::getRedis()->keys('blocked_ip:*');
        $cleared = 0;

        foreach ($keys as $key) {
            Cache::forget($key);
            $cleared++;
        }

        return $cleared;
    }

    /**
     * Count recent security incidents from log file
     */
    protected function countRecentIncidents(string $logFile): int
    {
        $content = file_get_contents($logFile);
        $lines = explode("\n", $content);
        $count = 0;
        $cutoff = now()->subDays(7);

        foreach ($lines as $line) {
            if (str_contains($line, 'Suspicious activity detected') || 
                str_contains($line, 'ALERT')) {
                // Extract timestamp and check if within last 7 days
                if (preg_match('/\[(\d{4}-\d{2}-\d{2})/', $line, $matches)) {
                    $logDate = Carbon::createFromFormat('Y-m-d', $matches[1]);
                    if ($logDate->gte($cutoff)) {
                        $count++;
                    }
                }
            }
        }

        return $count;
    }

    /**
     * Get color for security level
     */
    protected function getSecurityLevelColor(string $level): string
    {
        return match($level) {
            'critical' => 'error',
            'warning' => 'comment',
            'high' => 'info',
            default => 'line'
        };
    }

    /**
     * Check if any option is provided
     */
    protected function hasAnyOption(): bool
    {
        return $this->option('cleanup') || 
               $this->option('metrics') || 
               $this->option('blocked-ips') || 
               $this->option('audit') || 
               $this->option('reset-violations') ||
               $this->option('all');
    }

    /**
     * Show usage information
     */
    protected function showUsage(): void
    {
        $this->info('Usage: php artisan security:maintenance [options]');
        $this->newLine();
        $this->line('Options:');
        $this->line('  --cleanup         Clean up expired tokens and cache entries');
        $this->line('  --metrics         Display security metrics');
        $this->line('  --blocked-ips     Show blocked IP addresses');
        $this->line('  --audit           Generate security audit report');
        $this->line('  --reset-violations Reset rate limit violations');
        $this->line('  --all             Run all maintenance tasks');
        $this->newLine();
        $this->info('Example: php artisan security:maintenance --cleanup --metrics');
    }
}