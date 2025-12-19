<?php

namespace App\Services;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Carbon\Carbon;

class MonitoringService
{
    protected $config;
    protected $metrics = [];

    public function __construct()
    {
        $this->config = config('monitoring');
    }

    /**
     * Record a performance metric
     */
    public function recordMetric(string $name, $value, array $tags = []): void
    {
        if (!$this->config['enabled']) {
            return;
        }

        $metric = [
            'name' => $name,
            'value' => $value,
            'tags' => $tags,
            'timestamp' => now()->toISOString(),
        ];

        // Store in memory for batching
        $this->metrics[] = $metric;

        // Batch write to reduce I/O
        if (count($this->metrics) >= 10) {
            $this->flushMetrics();
        }
    }

    /**
     * Check system health
     */
    public function performHealthCheck(): array
    {
        $results = [];

        if (!$this->config['health_checks']['enabled']) {
            return ['status' => 'disabled'];
        }

        // Database health check
        if ($this->config['health_checks']['checks']['database']['enabled']) {
            $results['database'] = $this->checkDatabase();
        }

        // Cache health check
        if ($this->config['health_checks']['checks']['cache']['enabled']) {
            $results['cache'] = $this->checkCache();
        }

        // Storage health check
        if ($this->config['health_checks']['checks']['storage']['enabled']) {
            $results['storage'] = $this->checkStorage();
        }

        // Overall status
        $allHealthy = collect($results)->every(fn($result) => $result['status'] === 'healthy');
        $results['overall'] = [
            'status' => $allHealthy ? 'healthy' : 'unhealthy',
            'timestamp' => now()->toISOString(),
        ];

        return $results;
    }

    /**
     * Check database connectivity
     */
    protected function checkDatabase(): array
    {
        try {
            $start = microtime(true);
            DB::select($this->config['health_checks']['checks']['database']['query']);
            $duration = (microtime(true) - $start) * 1000;

            return [
                'status' => 'healthy',
                'response_time_ms' => round($duration, 2),
                'message' => 'Database connection successful',
            ];
        } catch (\Exception $e) {
            Log::error('Database health check failed', ['error' => $e->getMessage()]);
            
            return [
                'status' => 'unhealthy',
                'error' => $e->getMessage(),
                'message' => 'Database connection failed',
            ];
        }
    }

    /**
     * Check cache system
     */
    protected function checkCache(): array
    {
        try {
            $testKey = $this->config['health_checks']['checks']['cache']['test_key'];
            $testValue = 'health_check_' . time();
            
            $start = microtime(true);
            Cache::put($testKey, $testValue, 60);
            $retrieved = Cache::get($testKey);
            Cache::forget($testKey);
            $duration = (microtime(true) - $start) * 1000;

            if ($retrieved === $testValue) {
                return [
                    'status' => 'healthy',
                    'response_time_ms' => round($duration, 2),
                    'message' => 'Cache system working correctly',
                ];
            } else {
                return [
                    'status' => 'unhealthy',
                    'message' => 'Cache value mismatch',
                ];
            }
        } catch (\Exception $e) {
            Log::error('Cache health check failed', ['error' => $e->getMessage()]);
            
            return [
                'status' => 'unhealthy',
                'error' => $e->getMessage(),
                'message' => 'Cache system failed',
            ];
        }
    }

    /**
     * Check storage system
     */
    protected function checkStorage(): array
    {
        try {
            $testFile = $this->config['health_checks']['checks']['storage']['test_file'];
            $testContent = 'health_check_' . time();
            
            $start = microtime(true);
            Storage::put($testFile, $testContent);
            $retrieved = Storage::get($testFile);
            Storage::delete($testFile);
            $duration = (microtime(true) - $start) * 1000;

            if ($retrieved === $testContent) {
                return [
                    'status' => 'healthy',
                    'response_time_ms' => round($duration, 2),
                    'message' => 'Storage system working correctly',
                ];
            } else {
                return [
                    'status' => 'unhealthy',
                    'message' => 'Storage content mismatch',
                ];
            }
        } catch (\Exception $e) {
            Log::error('Storage health check failed', ['error' => $e->getMessage()]);
            
            return [
                'status' => 'unhealthy',
                'error' => $e->getMessage(),
                'message' => 'Storage system failed',
            ];
        }
    }

    /**
     * Monitor resource usage
     */
    public function checkResourceUsage(): array
    {
        $resources = [];

        // Memory usage
        if ($this->config['resources']['track_memory']) {
            $memoryUsage = memory_get_usage(true);
            $memoryLimit = $this->parseMemoryLimit(ini_get('memory_limit'));
            $memoryPercent = ($memoryUsage / $memoryLimit) * 100;

            $resources['memory'] = [
                'usage_bytes' => $memoryUsage,
                'usage_mb' => round($memoryUsage / 1024 / 1024, 2),
                'limit_mb' => round($memoryLimit / 1024 / 1024, 2),
                'usage_percent' => round($memoryPercent, 2),
                'status' => $this->getResourceStatus($memoryPercent, 'memory'),
            ];
        }

        // Database connections
        if ($this->config['resources']['track_database']) {
            try {
                $connections = DB::select('SHOW STATUS LIKE "Threads_connected"')[0] ?? null;
                $maxConnections = DB::select('SHOW VARIABLES LIKE "max_connections"')[0] ?? null;

                if ($connections && $maxConnections) {
                    $connectionPercent = ($connections->Value / $maxConnections->Value) * 100;
                    
                    $resources['database'] = [
                        'active_connections' => (int)$connections->Value,
                        'max_connections' => (int)$maxConnections->Value,
                        'usage_percent' => round($connectionPercent, 2),
                        'status' => $this->getResourceStatus($connectionPercent, 'db_connections'),
                    ];
                }
            } catch (\Exception $e) {
                $resources['database'] = [
                    'status' => 'error',
                    'error' => 'Could not retrieve database connection info',
                ];
            }
        }

        // Storage usage (approximate)
        if ($this->config['resources']['track_storage']) {
            try {
                $storagePath = storage_path();
                $storageSize = $this->getDirectorySize($storagePath);
                
                $resources['storage'] = [
                    'usage_mb' => round($storageSize / 1024 / 1024, 2),
                    'path' => $storagePath,
                    'status' => 'monitored',
                ];
            } catch (\Exception $e) {
                $resources['storage'] = [
                    'status' => 'error',
                    'error' => 'Could not calculate storage usage',
                ];
            }
        }

        return $resources;
    }

    /**
     * Get resource status based on thresholds
     */
    protected function getResourceStatus(float $percent, string $type): string
    {
        $warningKey = $type . '_warning';
        $criticalKey = $type . '_critical';
        
        $warningThreshold = $this->config['resources']['thresholds'][$warningKey] ?? 80;
        $criticalThreshold = $this->config['resources']['thresholds'][$criticalKey] ?? 90;

        if ($percent >= $criticalThreshold) {
            return 'critical';
        } elseif ($percent >= $warningThreshold) {
            return 'warning';
        } else {
            return 'healthy';
        }
    }

    /**
     * Parse memory limit string to bytes
     */
    protected function parseMemoryLimit(string $limit): int
    {
        $limit = trim($limit);
        $last = strtolower($limit[strlen($limit) - 1]);
        $value = (int) $limit;

        switch ($last) {
            case 'g':
                $value *= 1024;
            case 'm':
                $value *= 1024;
            case 'k':
                $value *= 1024;
        }

        return $value;
    }

    /**
     * Get directory size recursively
     */
    protected function getDirectorySize(string $directory): int
    {
        $size = 0;
        
        try {
            $iterator = new \RecursiveIteratorIterator(
                new \RecursiveDirectoryIterator($directory, \RecursiveDirectoryIterator::SKIP_DOTS)
            );

            foreach ($iterator as $file) {
                if ($file->isFile()) {
                    $size += $file->getSize();
                }
            }
        } catch (\Exception $e) {
            // If we can't read directory, return 0
            return 0;
        }

        return $size;
    }

    /**
     * Flush metrics to storage
     */
    public function flushMetrics(): void
    {
        if (empty($this->metrics)) {
            return;
        }

        try {
            // In free tier, just log important metrics
            foreach ($this->metrics as $metric) {
                if ($this->isImportantMetric($metric['name'])) {
                    Log::info('Metric recorded', $metric);
                }
            }

            // Clear the metrics buffer
            $this->metrics = [];
        } catch (\Exception $e) {
            Log::error('Failed to flush metrics', ['error' => $e->getMessage()]);
        }
    }

    /**
     * Check if metric is important enough to log in free tier
     */
    protected function isImportantMetric(string $name): bool
    {
        $importantMetrics = [
            'response_time',
            'error_rate',
            'memory_usage',
            'database_query_time',
            'health_check_failed',
        ];

        foreach ($importantMetrics as $important) {
            if (str_contains($name, $important)) {
                return true;
            }
        }

        return false;
    }

    /**
     * Record an error
     */
    public function recordError(\Throwable $exception, array $context = []): void
    {
        if (!$this->config['error_tracking']['enabled']) {
            return;
        }

        $errorData = [
            'message' => $exception->getMessage(),
            'file' => $exception->getFile(),
            'line' => $exception->getLine(),
            'trace' => $exception->getTraceAsString(),
            'context' => $context,
            'timestamp' => now()->toISOString(),
        ];

        // Check if this is a critical error
        $isCritical = $this->isCriticalError($exception);

        if ($isCritical) {
            Log::critical('Critical error occurred', $errorData);
        } else {
            Log::error('Error occurred', $errorData);
        }

        // Record metric
        $this->recordMetric('error_occurred', 1, [
            'type' => get_class($exception),
            'critical' => $isCritical,
        ]);
    }

    /**
     * Check if error is critical
     */
    protected function isCriticalError(\Throwable $exception): bool
    {
        $criticalErrors = $this->config['error_tracking']['critical_errors'] ?? [];
        $errorType = get_class($exception);
        $errorMessage = strtolower($exception->getMessage());

        foreach ($criticalErrors as $criticalPattern) {
            if (str_contains($errorMessage, strtolower($criticalPattern))) {
                return true;
            }
        }

        return false;
    }

    /**
     * Get monitoring dashboard data
     */
    public function getDashboardData(): array
    {
        return [
            'health' => $this->performHealthCheck(),
            'resources' => $this->checkResourceUsage(),
            'timestamp' => now()->toISOString(),
            'free_tier' => [
                'optimizations_enabled' => config('free-hosting.enabled'),
                'monitoring_lightweight' => $this->config['analytics']['lightweight_mode'],
            ],
        ];
    }
}