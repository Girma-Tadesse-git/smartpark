<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Free Hosting Optimization Configuration
    |--------------------------------------------------------------------------
    |
    | This configuration file contains settings specifically optimized for
    | free hosting tiers like Railway, Heroku, Vercel, and Netlify.
    | These settings help reduce resource usage while maintaining functionality.
    |
    */

    'enabled' => env('FREE_HOSTING_OPTIMIZATION', env('APP_ENV') === 'production'),

    /*
    |--------------------------------------------------------------------------
    | Resource Limits for Free Tiers
    |--------------------------------------------------------------------------
    |
    | These limits help ensure the application stays within free tier
    | restrictions while providing optimal performance.
    |
    */

    'limits' => [
        'max_memory_usage' => env('FREE_TIER_MAX_MEMORY', '256M'),
        'max_execution_time' => env('FREE_TIER_MAX_EXECUTION', 30),
        'max_upload_size' => env('FREE_TIER_MAX_UPLOAD', '10M'),
        'max_concurrent_connections' => env('FREE_TIER_MAX_CONNECTIONS', 10),
        'max_database_connections' => env('FREE_TIER_MAX_DB_CONNECTIONS', 5),
    ],

    /*
    |--------------------------------------------------------------------------
    | Caching Strategy for Free Tiers
    |--------------------------------------------------------------------------
    |
    | Aggressive caching to reduce database queries and improve performance
    | on limited resources.
    |
    */

    'caching' => [
        'default_ttl' => env('FREE_TIER_CACHE_TTL', 300), // 5 minutes
        'aggressive_caching' => env('FREE_TIER_AGGRESSIVE_CACHE', true),
        'cache_queries' => env('FREE_TIER_CACHE_QUERIES', true),
        'cache_views' => env('FREE_TIER_CACHE_VIEWS', true),
        'cache_responses' => env('FREE_TIER_CACHE_RESPONSES', true),
        
        'ttl_by_type' => [
            'health_check' => 60,           // 1 minute
            'parking_slots' => 300,         // 5 minutes
            'user_data' => 600,             // 10 minutes
            'system_config' => 1800,        // 30 minutes
            'static_data' => 3600,          // 1 hour
        ],
    ],

    /*
    |--------------------------------------------------------------------------
    | Database Optimizations
    |--------------------------------------------------------------------------
    |
    | Settings to optimize database usage for free tier limitations.
    |
    */

    'database' => [
        'connection_pooling' => env('FREE_TIER_DB_POOLING', true),
        'lazy_loading' => env('FREE_TIER_LAZY_LOADING', true),
        'query_caching' => env('FREE_TIER_QUERY_CACHE', true),
        'batch_operations' => env('FREE_TIER_BATCH_OPS', true),
        
        'connection_limits' => [
            'max_connections' => env('FREE_TIER_DB_MAX_CONN', 5),
            'idle_timeout' => env('FREE_TIER_DB_IDLE_TIMEOUT', 60),
            'connection_lifetime' => env('FREE_TIER_DB_LIFETIME', 3600),
        ],
        
        'query_optimizations' => [
            'select_limit' => env('FREE_TIER_SELECT_LIMIT', 100),
            'join_limit' => env('FREE_TIER_JOIN_LIMIT', 3),
            'subquery_limit' => env('FREE_TIER_SUBQUERY_LIMIT', 2),
        ],
    ],

    /*
    |--------------------------------------------------------------------------
    | File Storage Optimizations
    |--------------------------------------------------------------------------
    |
    | Configuration for optimizing file storage on free tiers.
    |
    */

    'storage' => [
        'use_cloud_storage' => env('FREE_TIER_CLOUD_STORAGE', true),
        'compress_uploads' => env('FREE_TIER_COMPRESS_UPLOADS', true),
        'image_optimization' => env('FREE_TIER_IMAGE_OPTIMIZATION', true),
        'max_file_size' => env('FREE_TIER_MAX_FILE_SIZE', '5MB'),
        
        'compression' => [
            'image_quality' => env('FREE_TIER_IMAGE_QUALITY', 80),
            'max_dimensions' => env('FREE_TIER_MAX_DIMENSIONS', '1920x1080'),
            'formats' => ['webp', 'jpg', 'png'],
        ],
        
        'cleanup' => [
            'auto_cleanup' => env('FREE_TIER_AUTO_CLEANUP', true),
            'cleanup_interval' => env('FREE_TIER_CLEANUP_INTERVAL', 24), // hours
            'temp_file_lifetime' => env('FREE_TIER_TEMP_LIFETIME', 1), // hours
        ],
    ],

    /*
    |--------------------------------------------------------------------------
    | Performance Monitoring for Free Tiers
    |--------------------------------------------------------------------------
    |
    | Lightweight monitoring to track resource usage without overhead.
    |
    */

    'monitoring' => [
        'enabled' => env('FREE_TIER_MONITORING', true),
        'lightweight_mode' => env('FREE_TIER_MONITORING_LIGHT', true),
        'log_resource_usage' => env('FREE_TIER_LOG_RESOURCES', false),
        'alert_thresholds' => [
            'memory_usage' => 80,       // 80% of available memory
            'cpu_usage' => 80,          // 80% CPU usage
            'storage_usage' => 90,      // 90% storage usage
            'database_connections' => 80, // 80% of max connections
        ],
    ],

    /*
    |--------------------------------------------------------------------------
    | Platform-Specific Optimizations
    |--------------------------------------------------------------------------
    |
    | Different optimizations for different free hosting platforms.
    |
    */

    'platforms' => [
        'railway' => [
            'memory_limit' => '512M',
            'optimize_for_containers' => true,
            'use_health_checks' => true,
            'startup_time_optimization' => true,
        ],
        
        'heroku' => [
            'memory_limit' => '512M',
            'dyno_sleep_handling' => true,
            'buildpack_optimizations' => true,
            'process_management' => true,
        ],
        
        'vercel' => [
            'serverless_optimizations' => true,
            'cold_start_reduction' => true,
            'edge_caching' => true,
            'function_timeout' => 10,
        ],
        
        'netlify' => [
            'edge_functions' => true,
            'build_optimizations' => true,
            'static_optimization' => true,
            'redirect_optimization' => true,
        ],
    ],

    /*
    |--------------------------------------------------------------------------
    | Security Settings for Free Tiers
    |--------------------------------------------------------------------------
    |
    | Lightweight security measures that don't consume excessive resources.
    |
    */

    'security' => [
        'rate_limiting' => [
            'enabled' => env('FREE_TIER_RATE_LIMITING', true),
            'requests_per_minute' => env('FREE_TIER_RATE_LIMIT', 60),
            'burst_limit' => env('FREE_TIER_BURST_LIMIT', 10),
        ],
        
        'request_filtering' => [
            'max_request_size' => env('FREE_TIER_MAX_REQUEST_SIZE', '1MB'),
            'filter_suspicious_requests' => env('FREE_TIER_FILTER_REQUESTS', true),
            'block_malicious_ips' => env('FREE_TIER_BLOCK_IPS', false), // Disabled to save resources
        ],
        
        'data_validation' => [
            'strict_validation' => env('FREE_TIER_STRICT_VALIDATION', true),
            'input_sanitization' => env('FREE_TIER_INPUT_SANITIZATION', true),
            'output_encoding' => env('FREE_TIER_OUTPUT_ENCODING', true),
        ],
    ],

    /*
    |--------------------------------------------------------------------------
    | Cleanup and Maintenance
    |--------------------------------------------------------------------------
    |
    | Automated cleanup to prevent storage limits from being exceeded.
    |
    */

    'cleanup' => [
        'enabled' => env('FREE_TIER_CLEANUP_ENABLED', true),
        'schedule' => env('FREE_TIER_CLEANUP_SCHEDULE', 'daily'),
        
        'targets' => [
            'old_logs' => [
                'enabled' => true,
                'retention_days' => 7,
            ],
            'temp_files' => [
                'enabled' => true,
                'retention_hours' => 24,
            ],
            'cache_entries' => [
                'enabled' => true,
                'max_size' => '50MB',
            ],
            'old_sessions' => [
                'enabled' => true,
                'retention_hours' => 168, // 1 week
            ],
            'expired_tokens' => [
                'enabled' => true,
                'check_interval' => 'daily',
            ],
        ],
    ],

];