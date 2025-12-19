<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Monitoring Configuration for Free Hosting
    |--------------------------------------------------------------------------
    |
    | This configuration enables lightweight monitoring for free hosting tiers
    | without consuming excessive resources or requiring external services.
    |
    */

    'enabled' => env('MONITORING_ENABLED', env('APP_ENV') === 'production'),

    /*
    |--------------------------------------------------------------------------
    | Resource Monitoring
    |--------------------------------------------------------------------------
    |
    | Track system resources to ensure the application stays within
    | free tier limits and performs optimally.
    |
    */

    'resources' => [
        'track_memory' => env('MONITOR_MEMORY', true),
        'track_cpu' => env('MONITOR_CPU', false), // Disabled for free tier
        'track_storage' => env('MONITOR_STORAGE', true),
        'track_database' => env('MONITOR_DATABASE', true),
        
        'thresholds' => [
            'memory_warning' => env('MEMORY_WARNING_THRESHOLD', 80), // 80%
            'memory_critical' => env('MEMORY_CRITICAL_THRESHOLD', 90), // 90%
            'storage_warning' => env('STORAGE_WARNING_THRESHOLD', 85), // 85%
            'storage_critical' => env('STORAGE_CRITICAL_THRESHOLD', 95), // 95%
            'db_connections_warning' => env('DB_CONNECTIONS_WARNING', 80), // 80%
        ],
        
        'check_interval' => env('RESOURCE_CHECK_INTERVAL', 300), // 5 minutes
    ],

    /*
    |--------------------------------------------------------------------------
    | Application Performance Monitoring
    |--------------------------------------------------------------------------
    |
    | Monitor application performance metrics that are crucial for
    | maintaining good user experience on free hosting.
    |
    */

    'performance' => [
        'track_response_times' => env('MONITOR_RESPONSE_TIMES', true),
        'track_slow_queries' => env('MONITOR_SLOW_QUERIES', true),
        'track_failed_requests' => env('MONITOR_FAILED_REQUESTS', true),
        'track_cache_hit_rate' => env('MONITOR_CACHE_HIT_RATE', true),
        
        'thresholds' => [
            'slow_response_threshold' => env('SLOW_RESPONSE_THRESHOLD', 5000), // 5 seconds
            'slow_query_threshold' => env('SLOW_QUERY_THRESHOLD', 2000), // 2 seconds
            'error_rate_threshold' => env('ERROR_RATE_THRESHOLD', 10), // 10% error rate
            'cache_hit_rate_threshold' => env('CACHE_HIT_RATE_THRESHOLD', 60), // 60% hit rate
        ],
        
        'sample_rate' => env('PERFORMANCE_SAMPLE_RATE', 10), // Sample 10% of requests
    ],

    /*
    |--------------------------------------------------------------------------
    | Error Tracking and Logging
    |--------------------------------------------------------------------------
    |
    | Comprehensive error tracking that works within free tier constraints.
    |
    */

    'error_tracking' => [
        'enabled' => env('ERROR_TRACKING_ENABLED', true),
        'log_errors' => env('LOG_ERRORS', true),
        'log_warnings' => env('LOG_WARNINGS', false), // Disabled to save space
        'log_info' => env('LOG_INFO', false), // Disabled to save space
        
        'error_aggregation' => env('ERROR_AGGREGATION', true),
        'max_errors_per_hour' => env('MAX_ERRORS_PER_HOUR', 100),
        'error_retention_days' => env('ERROR_RETENTION_DAYS', 7),
        
        'notification_channels' => [
            'log' => env('ERROR_NOTIFY_LOG', true),
            'email' => env('ERROR_NOTIFY_EMAIL', false), // Disabled for free tier
            'slack' => env('ERROR_NOTIFY_SLACK', false), // Disabled for free tier
        ],
        
        'critical_errors' => [
            'database_connection_failed',
            'payment_processing_error',
            'authentication_system_error',
            'file_upload_system_error',
        ],
    ],

    /*
    |--------------------------------------------------------------------------
    | Health Checks
    |--------------------------------------------------------------------------
    |
    | Regular health checks to ensure all system components are working
    | properly on free hosting platforms.
    |
    */

    'health_checks' => [
        'enabled' => env('HEALTH_CHECKS_ENABLED', true),
        'interval' => env('HEALTH_CHECK_INTERVAL', 300), // 5 minutes
        'timeout' => env('HEALTH_CHECK_TIMEOUT', 10), // 10 seconds
        
        'checks' => [
            'database' => [
                'enabled' => true,
                'query' => 'SELECT 1',
                'timeout' => 5,
            ],
            'cache' => [
                'enabled' => true,
                'test_key' => 'health_check_cache',
                'timeout' => 3,
            ],
            'storage' => [
                'enabled' => true,
                'test_file' => 'health_check.txt',
                'timeout' => 5,
            ],
            'external_apis' => [
                'enabled' => false, // Disabled for free tier
                'endpoints' => [],
            ],
        ],
        
        'failure_threshold' => env('HEALTH_FAILURE_THRESHOLD', 3),
        'recovery_threshold' => env('HEALTH_RECOVERY_THRESHOLD', 2),
    ],

    /*
    |--------------------------------------------------------------------------
    | Usage Analytics
    |--------------------------------------------------------------------------
    |
    | Track application usage patterns to optimize for free tier limits.
    |
    */

    'analytics' => [
        'enabled' => env('ANALYTICS_ENABLED', true),
        'lightweight_mode' => env('ANALYTICS_LIGHTWEIGHT', true),
        
        'track' => [
            'user_registrations' => true,
            'parking_reservations' => true,
            'payment_transactions' => true,
            'api_endpoint_usage' => true,
            'feature_usage' => true,
        ],
        
        'aggregation' => [
            'daily_summaries' => true,
            'weekly_summaries' => false, // Disabled to save resources
            'monthly_summaries' => false, // Disabled to save resources
        ],
        
        'retention' => [
            'raw_data_days' => env('ANALYTICS_RAW_RETENTION', 3),
            'summary_data_days' => env('ANALYTICS_SUMMARY_RETENTION', 30),
        ],
    ],

    /*
    |--------------------------------------------------------------------------
    | Free Tier Specific Monitoring
    |--------------------------------------------------------------------------
    |
    | Monitor specific metrics that are important for free hosting tiers.
    |
    */

    'free_tier' => [
        'track_bandwidth' => env('MONITOR_BANDWIDTH', true),
        'track_request_count' => env('MONITOR_REQUEST_COUNT', true),
        'track_build_time' => env('MONITOR_BUILD_TIME', true),
        'track_cold_starts' => env('MONITOR_COLD_STARTS', true),
        
        'limits' => [
            'monthly_bandwidth_gb' => env('FREE_TIER_BANDWIDTH_LIMIT', 100),
            'monthly_requests' => env('FREE_TIER_REQUEST_LIMIT', 100000),
            'daily_build_minutes' => env('FREE_TIER_BUILD_LIMIT', 300),
        ],
        
        'alerts' => [
            'bandwidth_warning_percent' => 80,
            'requests_warning_percent' => 80,
            'build_time_warning_percent' => 80,
        ],
    ],

    /*
    |--------------------------------------------------------------------------
    | Notification Settings
    |--------------------------------------------------------------------------
    |
    | Configure how monitoring alerts are delivered.
    |
    */

    'notifications' => [
        'enabled' => env('MONITORING_NOTIFICATIONS', true),
        'rate_limit' => env('NOTIFICATION_RATE_LIMIT', 10), // Max 10 per hour
        
        'channels' => [
            'log' => [
                'enabled' => true,
                'level' => 'warning',
            ],
            'email' => [
                'enabled' => env('NOTIFICATION_EMAIL_ENABLED', false),
                'recipients' => env('NOTIFICATION_EMAIL_RECIPIENTS', ''),
                'rate_limit' => 5, // Max 5 emails per hour
            ],
        ],
        
        'alert_types' => [
            'resource_threshold_exceeded' => true,
            'health_check_failed' => true,
            'critical_error_occurred' => true,
            'free_tier_limit_approaching' => true,
        ],
    ],

    /*
    |--------------------------------------------------------------------------
    | Data Retention and Cleanup
    |--------------------------------------------------------------------------
    |
    | Automatic cleanup to prevent storage from exceeding free tier limits.
    |
    */

    'cleanup' => [
        'enabled' => env('MONITORING_CLEANUP_ENABLED', true),
        'schedule' => env('MONITORING_CLEANUP_SCHEDULE', 'daily'),
        
        'retention_policies' => [
            'error_logs' => env('ERROR_LOG_RETENTION_DAYS', 7),
            'performance_metrics' => env('PERFORMANCE_METRICS_RETENTION_DAYS', 3),
            'health_check_results' => env('HEALTH_CHECK_RETENTION_DAYS', 7),
            'analytics_data' => env('ANALYTICS_RETENTION_DAYS', 30),
        ],
        
        'cleanup_thresholds' => [
            'max_log_size_mb' => env('MAX_LOG_SIZE_MB', 50),
            'max_metrics_records' => env('MAX_METRICS_RECORDS', 10000),
        ],
    ],

    /*
    |--------------------------------------------------------------------------
    | Platform-Specific Settings
    |--------------------------------------------------------------------------
    |
    | Different monitoring settings for different hosting platforms.
    |
    */

    'platforms' => [
        'railway' => [
            'use_railway_metrics' => env('USE_RAILWAY_METRICS', true),
            'monitor_credit_usage' => env('MONITOR_RAILWAY_CREDITS', true),
        ],
        'heroku' => [
            'use_heroku_metrics' => env('USE_HEROKU_METRICS', true),
            'monitor_dyno_hours' => env('MONITOR_DYNO_HOURS', true),
        ],
        'vercel' => [
            'use_vercel_analytics' => env('USE_VERCEL_ANALYTICS', true),
            'monitor_function_executions' => env('MONITOR_VERCEL_FUNCTIONS', true),
        ],
        'netlify' => [
            'use_netlify_analytics' => env('USE_NETLIFY_ANALYTICS', true),
            'monitor_build_minutes' => env('MONITOR_NETLIFY_BUILDS', true),
        ],
    ],

];