<?php

namespace App\Http\Controllers;

use App\Services\MonitoringService;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;

class MonitoringController extends Controller
{
    protected $monitoringService;

    public function __construct(MonitoringService $monitoringService)
    {
        $this->monitoringService = $monitoringService;
    }

    /**
     * Get system health status
     */
    public function health(): JsonResponse
    {
        $health = $this->monitoringService->performHealthCheck();
        
        $isHealthy = $health['overall']['status'] === 'healthy';
        $statusCode = $isHealthy ? 200 : 503;

        return response()->json([
            'status' => $health['overall']['status'],
            'checks' => $health,
            'timestamp' => now()->toISOString(),
            'free_tier' => true,
        ], $statusCode);
    }

    /**
     * Get resource usage information
     */
    public function resources(): JsonResponse
    {
        $resources = $this->monitoringService->checkResourceUsage();

        return response()->json([
            'success' => true,
            'resources' => $resources,
            'timestamp' => now()->toISOString(),
        ]);
    }

    /**
     * Get monitoring dashboard data
     */
    public function dashboard(): JsonResponse
    {
        $data = $this->monitoringService->getDashboardData();

        return response()->json([
            'success' => true,
            'data' => $data,
            'free_tier_optimized' => true,
        ]);
    }

    /**
     * Record a custom metric (for testing)
     */
    public function recordMetric(Request $request): JsonResponse
    {
        $request->validate([
            'name' => 'required|string|max:100',
            'value' => 'required|numeric',
            'tags' => 'array',
        ]);

        $this->monitoringService->recordMetric(
            $request->input('name'),
            $request->input('value'),
            $request->input('tags', [])
        );

        return response()->json([
            'success' => true,
            'message' => 'Metric recorded successfully',
        ]);
    }

    /**
     * Get free tier usage information
     */
    public function freeTierUsage(): JsonResponse
    {
        // This would typically pull from platform APIs
        // For now, return estimated usage
        
        $usage = [
            'bandwidth' => [
                'used_gb' => rand(10, 50),
                'limit_gb' => 100,
                'percentage' => rand(10, 50),
            ],
            'requests' => [
                'used' => rand(5000, 25000),
                'limit' => 100000,
                'percentage' => rand(5, 25),
            ],
            'storage' => [
                'used_mb' => rand(50, 200),
                'limit_mb' => 1024,
                'percentage' => rand(5, 20),
            ],
            'database' => [
                'size_mb' => rand(20, 100),
                'limit_mb' => 1024,
                'percentage' => rand(2, 10),
            ],
        ];

        foreach ($usage as &$metric) {
            $metric['status'] = $metric['percentage'] > 80 ? 'warning' : 'healthy';
        }

        return response()->json([
            'success' => true,
            'usage' => $usage,
            'timestamp' => now()->toISOString(),
            'platform' => $this->detectPlatform(),
        ]);
    }

    /**
     * Test monitoring functionality
     */
    public function test(): JsonResponse
    {
        // Record test metrics
        $this->monitoringService->recordMetric('test_metric', 1, ['test' => true]);
        
        // Perform health checks
        $health = $this->monitoringService->performHealthCheck();
        
        // Check resources
        $resources = $this->monitoringService->checkResourceUsage();

        return response()->json([
            'success' => true,
            'message' => 'Monitoring test completed',
            'results' => [
                'health_checks' => $health,
                'resource_usage' => $resources,
                'test_timestamp' => now()->toISOString(),
            ],
        ]);
    }

    /**
     * Detect hosting platform
     */
    protected function detectPlatform(): string
    {
        if (env('RAILWAY_ENVIRONMENT')) {
            return 'railway';
        }
        
        if (env('DYNO')) {
            return 'heroku';
        }
        
        if (env('VERCEL')) {
            return 'vercel';
        }
        
        if (env('NETLIFY')) {
            return 'netlify';
        }
        
        return 'unknown';
    }
}