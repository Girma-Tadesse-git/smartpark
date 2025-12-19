<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Default Reverb Server
    |--------------------------------------------------------------------------
    |
    | This option controls the default server used by Reverb to handle
    | incoming messages as well as broadcasting message to all your
    | connected clients. At this time only "reverb" is supported.
    |
    */

    'default' => env('REVERB_SERVER', 'reverb'),

    /*
    |--------------------------------------------------------------------------
    | Reverb Servers
    |--------------------------------------------------------------------------
    |
    | Here you may define details for each of the supported Reverb servers.
    | Each server has its own configuration options that are defined in
    | the array below. You should ensure all the options are present.
    |
    */

    'servers' => [

        'reverb' => [
            // Optimize for free hosting tiers
            'host' => env('REVERB_SERVER_HOST', '0.0.0.0'),
            'port' => env('REVERB_SERVER_PORT', env('PORT', 8080)),
            'path' => env('REVERB_SERVER_PATH', ''),
            'hostname' => env('REVERB_HOST', env('APP_URL', 'localhost')),
            'options' => [
                'tls' => [],
            ],
            'max_request_size' => env('REVERB_MAX_REQUEST_SIZE', 5_000), // Reduced for free tier
            'scaling' => [
                'enabled' => env('REVERB_SCALING_ENABLED', false), // Disabled for free tier
                'channel' => env('REVERB_SCALING_CHANNEL', 'reverb'),
                'server' => [
                    'url' => env('REDIS_URL'),
                    'host' => env('REDIS_HOST', '127.0.0.1'),
                    'port' => env('REDIS_PORT', '6379'),
                    'username' => env('REDIS_USERNAME'),
                    'password' => env('REDIS_PASSWORD'),
                    'database' => env('REDIS_DB', '0'),
                    'timeout' => env('REDIS_TIMEOUT', 30), // Reduced timeout
                ],
            ],
            'pulse_ingest_interval' => env('REVERB_PULSE_INGEST_INTERVAL', 30), // Increased interval
            'telescope_ingest_interval' => env('REVERB_TELESCOPE_INGEST_INTERVAL', 30), // Increased interval
        ],

    ],

    /*
    |--------------------------------------------------------------------------
    | Reverb Applications
    |--------------------------------------------------------------------------
    |
    | Here you may define how Reverb applications are managed. If you choose
    | to use the "config" provider, you may define an array of apps which
    | your server will support, including their connection credentials.
    | Optimized for free hosting with reduced resource usage.
    |
    */

    'apps' => [

        'provider' => 'config',

        'apps' => [
            [
                'key' => env('REVERB_APP_KEY', 'free-tier-key'),
                'secret' => env('REVERB_APP_SECRET', 'free-tier-secret'),
                'app_id' => env('REVERB_APP_ID', 'smart-parking'),
                'options' => [
                    'host' => env('REVERB_HOST', parse_url(env('APP_URL', 'http://localhost'), PHP_URL_HOST)),
                    'port' => env('REVERB_PORT', env('APP_ENV') === 'production' ? 443 : 6001),
                    'scheme' => env('REVERB_SCHEME', env('APP_ENV') === 'production' ? 'https' : 'http'),
                    'useTLS' => env('REVERB_SCHEME', env('APP_ENV') === 'production' ? 'https' : 'http') === 'https',
                ],
                'allowed_origins' => env('APP_ENV') === 'production' 
                    ? [env('SANCTUM_STATEFUL_DOMAINS', '*')] 
                    : ['*'],
                'ping_interval' => env('REVERB_APP_PING_INTERVAL', 120), // Increased for free tier
                'activity_timeout' => env('REVERB_APP_ACTIVITY_TIMEOUT', 60), // Increased timeout
                'max_message_size' => env('REVERB_APP_MAX_MESSAGE_SIZE', 5_000), // Reduced for free tier
                'max_connections' => env('REVERB_APP_MAX_CONNECTIONS', 100), // Limit connections
            ],
        ],

    ],

];
