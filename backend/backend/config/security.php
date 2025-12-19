<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Security Configuration
    |--------------------------------------------------------------------------
    |
    | This file contains the security configuration for the Smart Parking System.
    | All security-related settings are centralized here for easy management.
    |
    */

    /*
    |--------------------------------------------------------------------------
    | Rate Limiting Configuration
    |--------------------------------------------------------------------------
    |
    | Configure rate limiting settings for different user roles and operations.
    |
    */

    'rate_limiting' => [
        'enabled' => env('SECURITY_RATE_LIMITING_ENABLED', true),
        
        'limits' => [
            'public' => [
                'authentication' => ['requests' => 5, 'window' => 60],
                'read_operations' => ['requests' => 100, 'window' => 60],
                'write_operations' => ['requests' => 20, 'window' => 60],
                'file_operations' => ['requests' => 10, 'window' => 60],
                'reports' => ['requests' => 10, 'window' => 60],
            ],
            'customer' => [
                'authentication' => ['requests' => 5, 'window' => 60],
                'read_operations' => ['requests' => 200, 'window' => 60],
                'write_operations' => ['requests' => 50, 'window' => 60],
                'file_operations' => ['requests' => 20, 'window' => 60],
                'reports' => ['requests' => 30, 'window' => 60],
            ],
            'agent' => [
                'authentication' => ['requests' => 5, 'window' => 60],
                'read_operations' => ['requests' => 500, 'window' => 60],
                'write_operations' => ['requests' => 200, 'window' => 60],
                'file_operations' => ['requests' => 50, 'window' => 60],
                'reports' => ['requests' => 100, 'window' => 60],
            ],
            'admin' => [
                'authentication' => ['requests' => 5, 'window' => 60],
                'read_operations' => ['requests' => 1000, 'window' => 60],
                'write_operations' => ['requests' => 500, 'window' => 60],
                'file_operations' => ['requests' => 100, 'window' => 60],
                'reports' => ['requests' => 200, 'window' => 60],
            ],
        ],
        
        'progressive_penalties' => [
            1 => ['delay' => 0, 'block_duration' => 0],
            2 => ['delay' => 1, 'block_duration' => 60],
            3 => ['delay' => 5, 'block_duration' => 300],
            4 => ['delay' => 15, 'block_duration' => 900],
            5 => ['delay' => 30, 'block_duration' => 3600],
        ],
    ],

    /*
    |--------------------------------------------------------------------------
    | Token Security Configuration
    |--------------------------------------------------------------------------
    |
    | Configure token security settings including expiration and rotation.
    |
    */

    'token_security' => [
        'enabled' => env('SECURITY_TOKEN_SECURITY_ENABLED', true),
        
        'max_lifetime' => env('TOKEN_MAX_LIFETIME', 1440), // 24 hours in minutes
        'refresh_threshold' => env('TOKEN_REFRESH_THRESHOLD', 240), // 4 hours
        'max_tokens_per_user' => env('MAX_TOKENS_PER_USER', 5),
        'blacklist_duration' => env('TOKEN_BLACKLIST_DURATION', 86400), // 24 hours
        
        'rotation' => [
            'enabled' => env('TOKEN_ROTATION_ENABLED', true),
            'auto_rotate' => env('TOKEN_AUTO_ROTATE', true),
        ],
        
        'binding' => [
            'enabled' => env('TOKEN_BINDING_ENABLED', true),
            'check_ip' => env('TOKEN_CHECK_IP', true),
            'check_user_agent' => env('TOKEN_CHECK_USER_AGENT', true),
            'auto_revoke_suspicious' => env('TOKEN_AUTO_REVOKE_SUSPICIOUS', true),
        ],
    ],

    /*
    |--------------------------------------------------------------------------
    | Input Validation Configuration
    |--------------------------------------------------------------------------
    |
    | Configure input validation and sanitization settings.
    |
    */

    'input_validation' => [
        'enabled' => env('SECURITY_INPUT_VALIDATION_ENABLED', true),
        
        'max_request_size' => env('MAX_REQUEST_SIZE', 1048576), // 1MB
        'strict_validation' => env('STRICT_VALIDATION', true),
        'auto_sanitize' => env('AUTO_SANITIZE_INPUT', true),
        
        'dangerous_patterns' => [
            'sql_injection' => [
                '/(\bunion\b.*\bselect\b)/i',
                '/(\bselect\b.*\bfrom\b)/i',
                '/(\bdrop\b.*\btable\b)/i',
                '/(\binsert\b.*\binto\b)/i',
                '/(\bupdate\b.*\bset\b)/i',
                '/(\bdelete\b.*\bfrom\b)/i',
                '/(\'|\";|\s--|;)/i',
            ],
            'xss' => [
                '/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/i',
                '/javascript:/i',
                '/vbscript:/i',
                '/onload\s*=/i',
                '/onerror\s*=/i',
                '/onclick\s*=/i',
                '/alert\s*\(/i',
            ],
            'path_traversal' => [
                '/\.\.\//',
                '/\.\.\\//',
                '/\/etc\/passwd/',
                '/\/windows\/system32/',
            ],
            'command_injection' => [
                '/\|/',
                '/&&/',
                '/;/',
                '/`/',
                '/\$\(/',
            ],
        ],
    ],

    /*
    |--------------------------------------------------------------------------
    | File Upload Security Configuration
    |--------------------------------------------------------------------------
    |
    | Configure file upload security settings.
    |
    */

    'file_upload' => [
        'enabled' => env('SECURITY_FILE_UPLOAD_ENABLED', true),
        
        'max_file_size' => env('MAX_FILE_SIZE', 2048), // 2MB in KB
        'quarantine_enabled' => env('FILE_QUARANTINE_ENABLED', true),
        'virus_scan_enabled' => env('VIRUS_SCAN_ENABLED', false),
        
        'allowed_mime_types' => [
            'image/jpeg',
            'image/png',
            'image/gif',
            'image/webp',
            'application/pdf',
            'text/plain',
            'text/csv',
        ],
        
        'allowed_extensions' => [
            'jpg', 'jpeg', 'png', 'gif', 'webp',
            'pdf', 'txt', 'csv'
        ],
        
        'forbidden_extensions' => [
            'php', 'php3', 'php4', 'php5', 'phtml',
            'exe', 'bat', 'com', 'cmd', 'scr',
            'js', 'jar', 'vbs', 'wsf', 'wsh',
            'asp', 'aspx', 'jsp', 'cgi', 'pl'
        ],
        
        'magic_bytes' => [
            'jpg' => ['FF D8 FF'],
            'jpeg' => ['FF D8 FF'],
            'png' => ['89 50 4E 47'],
            'gif' => ['47 49 46 38'],
            'pdf' => ['25 50 44 46'],
            'webp' => ['52 49 46 46']
        ],
    ],

    /*
    |--------------------------------------------------------------------------
    | Security Headers Configuration
    |--------------------------------------------------------------------------
    |
    | Configure security headers for HTTP responses.
    |
    */

    'headers' => [
        'enabled' => env('SECURITY_HEADERS_ENABLED', true),
        
        'hsts' => [
            'enabled' => env('HSTS_ENABLED', true),
            'max_age' => env('HSTS_MAX_AGE', 31536000), // 1 year
            'include_subdomains' => env('HSTS_INCLUDE_SUBDOMAINS', true),
            'preload' => env('HSTS_PRELOAD', true),
        ],
        
        'csp' => [
            'enabled' => env('CSP_ENABLED', true),
            'report_only' => env('CSP_REPORT_ONLY', false),
            'report_uri' => env('CSP_REPORT_URI', '/api/csp-report'),
            
            'directives' => [
                'default-src' => "'self'",
                'script-src' => "'self' 'nonce-{nonce}'",
                'style-src' => "'self' 'nonce-{nonce}'",
                'img-src' => "'self' data: https:",
                'font-src' => "'self'",
                'connect-src' => "'self'",
                'media-src' => "'self'",
                'object-src' => "'none'",
                'child-src' => "'none'",
                'frame-src' => "'none'",
                'worker-src' => "'self'",
                'manifest-src' => "'self'",
                'form-action' => "'self'",
                'frame-ancestors' => "'none'",
                'base-uri' => "'self'",
                'upgrade-insecure-requests' => true,
            ],
        ],
        
        'permissions_policy' => [
            'enabled' => env('PERMISSIONS_POLICY_ENABLED', true),
            'directives' => [
                'geolocation' => '()',
                'microphone' => '()',
                'camera' => '()',
                'payment' => '()',
                'usb' => '()',
                'magnetometer' => '()',
                'gyroscope' => '()',
                'speaker' => '()',
                'vibrate' => '()',
                'fullscreen' => '()',
            ],
        ],
    ],

    /*
    |--------------------------------------------------------------------------
    | Security Monitoring Configuration
    |--------------------------------------------------------------------------
    |
    | Configure security monitoring and alerting.
    |
    */

    'monitoring' => [
        'enabled' => env('SECURITY_MONITORING_ENABLED', true),
        
        'threat_detection' => [
            'enabled' => env('THREAT_DETECTION_ENABLED', true),
            'auto_block' => env('AUTO_BLOCK_THREATS', true),
            'block_duration' => env('THREAT_BLOCK_DURATION', 86400), // 24 hours
            
            'risk_levels' => [
                'sql_injection' => 10,
                'command_injection' => 10,
                'php_injection' => 10,
                'xss' => 7,
                'path_traversal' => 8,
                'ldap_injection' => 6,
                'xpath_injection' => 5,
            ],
            
            'auto_block_threshold' => env('AUTO_BLOCK_THRESHOLD', 8),
        ],
        
        'metrics' => [
            'enabled' => env('SECURITY_METRICS_ENABLED', true),
            'retention_days' => env('SECURITY_METRICS_RETENTION', 30),
            'aggregate_daily' => env('AGGREGATE_DAILY_METRICS', true),
        ],
        
        'alerts' => [
            'enabled' => env('SECURITY_ALERTS_ENABLED', true),
            'channels' => ['log', 'email'],
            'email_recipients' => env('SECURITY_ALERT_EMAILS', ''),
            'rate_limit' => env('ALERT_RATE_LIMIT', 10), // Max 10 alerts per hour
            
            'alert_types' => [
                'suspicious_activity' => true,
                'failed_authentication' => true,
                'rate_limit_violation' => true,
                'file_upload_violation' => true,
                'token_abuse' => true,
                'ip_blocked' => true,
            ],
        ],
    ],

    /*
    |--------------------------------------------------------------------------
    | Security Logging Configuration
    |--------------------------------------------------------------------------
    |
    | Configure security event logging.
    |
    */

    'logging' => [
        'enabled' => env('SECURITY_LOGGING_ENABLED', true),
        
        'channels' => [
            'security' => [
                'driver' => 'daily',
                'path' => storage_path('logs/security.log'),
                'level' => env('SECURITY_LOG_LEVEL', 'info'),
                'days' => env('SECURITY_LOG_RETENTION_DAYS', 30),
            ],
            'audit' => [
                'driver' => 'daily',
                'path' => storage_path('logs/audit.log'),
                'level' => env('AUDIT_LOG_LEVEL', 'info'),
                'days' => env('AUDIT_LOG_RETENTION_DAYS', 90),
            ],
        ],
        
        'events' => [
            'authentication' => true,
            'password_reset' => true,
            'user_management' => true,
            'sensitive_data_access' => true,
            'file_operations' => true,
            'configuration_changes' => true,
            'suspicious_activity' => true,
            'rate_limit_violations' => true,
            'token_events' => true,
        ],
        
        'exclude_paths' => [
            'api/health',
            'api/status',
            'api/debug-auth',
        ],
    ],

    /*
    |--------------------------------------------------------------------------
    | Compliance Configuration
    |--------------------------------------------------------------------------
    |
    | Configure compliance-related security settings.
    |
    */

    'compliance' => [
        'enabled' => env('SECURITY_COMPLIANCE_ENABLED', false),
        
        'gdpr' => [
            'enabled' => env('GDPR_COMPLIANCE_ENABLED', false),
            'data_retention_days' => env('GDPR_DATA_RETENTION_DAYS', 365),
            'anonymization_enabled' => env('GDPR_ANONYMIZATION_ENABLED', false),
        ],
        
        'iso27001' => [
            'enabled' => env('ISO27001_COMPLIANCE_ENABLED', false),
            'audit_trail_required' => env('ISO27001_AUDIT_TRAIL', true),
            'access_control_matrix' => env('ISO27001_ACCESS_CONTROL', true),
        ],
        
        'pci_dss' => [
            'enabled' => env('PCI_DSS_COMPLIANCE_ENABLED', false),
            'encryption_required' => env('PCI_DSS_ENCRYPTION', true),
            'access_logging' => env('PCI_DSS_ACCESS_LOGGING', true),
        ],
    ],

];