<?php

return [

    /*
    |--------------------------------------------------------------------------
    | WebSocket Fallback Configuration for FREE Hosting
    |--------------------------------------------------------------------------
    |
    | This configuration provides fallback options for free hosting tiers
    | that may not support persistent WebSocket connections. The system
    | will automatically fall back to HTTP polling when WebSockets fail.
    |
    */

    'enabled' => env('WEBSOCKET_FALLBACK_ENABLED', true),

    /*
    |--------------------------------------------------------------------------
    | Polling Configuration
    |--------------------------------------------------------------------------
    |
    | When WebSocket connections fail, the system will use HTTP polling
    | to provide real-time-like updates. These settings control the
    | polling behavior for optimal performance on free tiers.
    |
    */

    'polling' => [
        'enabled' => env('POLLING_ENABLED', true),
        'interval' => env('POLLING_INTERVAL', 5000), // 5 seconds
        'max_retries' => env('POLLING_MAX_RETRIES', 3),
        'timeout' => env('POLLING_TIMEOUT', 10000), // 10 seconds
        'endpoints' => [
            'reservations' => '/api/reservations/updates',
            'slots' => '/api/slots/updates',
            'notifications' => '/api/notifications/updates',
        ],
    ],

    /*
    |--------------------------------------------------------------------------
    | WebSocket Detection
    |--------------------------------------------------------------------------
    |
    | These settings control how the system detects WebSocket availability
    | and decides when to fall back to polling.
    |
    */

    'detection' => [
        'timeout' => env('WS_DETECTION_TIMEOUT', 5000), // 5 seconds
        'max_attempts' => env('WS_DETECTION_MAX_ATTEMPTS', 3),
        'retry_delay' => env('WS_DETECTION_RETRY_DELAY', 2000), // 2 seconds
    ],

    /*
    |--------------------------------------------------------------------------
    | Broadcasting Fallback
    |--------------------------------------------------------------------------
    |
    | When WebSocket broadcasting is not available, these settings control
    | how events are stored and retrieved via HTTP polling.
    |
    */

    'broadcast_fallback' => [
        'driver' => env('BROADCAST_FALLBACK_DRIVER', 'database'),
        'table' => env('BROADCAST_FALLBACK_TABLE', 'broadcast_events'),
        'retention_hours' => env('BROADCAST_FALLBACK_RETENTION', 24), // 24 hours
        'max_events_per_poll' => env('BROADCAST_FALLBACK_MAX_EVENTS', 50),
    ],

    /*
    |--------------------------------------------------------------------------
    | Free Tier Optimizations
    |--------------------------------------------------------------------------
    |
    | Special optimizations for free hosting tiers to reduce resource
    | consumption while maintaining functionality.
    |
    */

    'free_tier' => [
        'reduce_frequency' => env('FREE_TIER_REDUCE_FREQUENCY', true),
        'batch_events' => env('FREE_TIER_BATCH_EVENTS', true),
        'cache_responses' => env('FREE_TIER_CACHE_RESPONSES', true),
        'cache_duration' => env('FREE_TIER_CACHE_DURATION', 30), // 30 seconds
        'max_concurrent_connections' => env('FREE_TIER_MAX_CONNECTIONS', 10),
    ],

    /*
    |--------------------------------------------------------------------------
    | Platform-Specific Settings
    |--------------------------------------------------------------------------
    |
    | Different free hosting platforms have different limitations.
    | These settings help optimize for specific platforms.
    |
    */

    'platforms' => [
        'railway' => [
            'websocket_support' => env('RAILWAY_WS_SUPPORT', false),
            'polling_preferred' => env('RAILWAY_POLLING_PREFERRED', true),
            'port_restrictions' => env('RAILWAY_PORT_RESTRICTIONS', true),
        ],
        'heroku' => [
            'websocket_support' => env('HEROKU_WS_SUPPORT', false),
            'polling_preferred' => env('HEROKU_POLLING_PREFERRED', true),
            'dyno_sleep' => env('HEROKU_DYNO_SLEEP', true),
        ],
        'vercel' => [
            'websocket_support' => false, // Vercel doesn't support WebSockets
            'polling_only' => true,
            'serverless' => true,
        ],
        'netlify' => [
            'websocket_support' => false, // Netlify doesn't support WebSockets
            'polling_only' => true,
            'static_only' => true,
        ],
    ],

    /*
    |--------------------------------------------------------------------------
    | Notification Types
    |--------------------------------------------------------------------------
    |
    | Define which types of notifications should be handled by the
    | fallback system when WebSockets are not available.
    |
    */

    'notification_types' => [
        'reservation_expired' => [
            'enabled' => true,
            'priority' => 'high',
            'polling_interval' => 3000, // 3 seconds for high priority
        ],
        'slot_status_changed' => [
            'enabled' => true,
            'priority' => 'medium',
            'polling_interval' => 5000, // 5 seconds for medium priority
        ],
        'payment_processed' => [
            'enabled' => true,
            'priority' => 'high',
            'polling_interval' => 3000,
        ],
        'system_notifications' => [
            'enabled' => true,
            'priority' => 'low',
            'polling_interval' => 10000, // 10 seconds for low priority
        ],
    ],

];