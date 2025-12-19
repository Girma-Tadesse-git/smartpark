<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\Response;

class FileUploadSecurityMiddleware
{
    /**
     * File upload security configuration
     */
    protected $config = [
        'max_file_size' => 2048, // 2MB in KB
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
        ]
    ];

    /**
     * Handle file upload security validation
     */
    public function handle(Request $request, Closure $next): Response
    {
        // Check if request contains file uploads
        if (!$request->hasFile('image') && !$this->hasFileUploads($request)) {
            return $next($request);
        }

        // Validate all uploaded files
        $validationResult = $this->validateAllFiles($request);
        
        if (!$validationResult['valid']) {
            $this->logSecurityThreat($request, 'file_upload_violation', $validationResult['errors']);
            return $this->createSecurityResponse($validationResult['message'], 400);
        }

        // Process and secure uploaded files
        $this->processUploadedFiles($request);

        return $next($request);
    }

    /**
     * Check if request has file uploads
     */
    protected function hasFileUploads(Request $request): bool
    {
        return $request->hasFile('file') || 
               $request->hasFile('document') || 
               $request->hasFile('attachment') ||
               count($request->allFiles()) > 0;
    }

    /**
     * Validate all uploaded files
     */
    protected function validateAllFiles(Request $request): array
    {
        $errors = [];
        $allFiles = $request->allFiles();

        foreach ($allFiles as $fieldName => $files) {
            // Handle both single files and file arrays
            $fileArray = is_array($files) ? $files : [$files];
            
            foreach ($fileArray as $file) {
                if ($file && $file->isValid()) {
                    $fileValidation = $this->validateSingleFile($file, $fieldName);
                    if (!$fileValidation['valid']) {
                        $errors[] = $fileValidation['error'];
                    }
                }
            }
        }

        return [
            'valid' => empty($errors),
            'errors' => $errors,
            'message' => empty($errors) ? 'All files valid' : 'File validation failed: ' . implode(', ', $errors)
        ];
    }

    /**
     * Validate a single uploaded file
     */
    protected function validateSingleFile($file, string $fieldName): array
    {
        $fileName = $file->getClientOriginalName();
        $fileSize = $file->getSize();
        $mimeType = $file->getMimeType();
        $extension = strtolower($file->getClientOriginalExtension());

        // 1. Check file size
        if ($fileSize > ($this->config['max_file_size'] * 1024)) {
            return [
                'valid' => false,
                'error' => "File '{$fileName}' exceeds maximum size limit of {$this->config['max_file_size']}KB"
            ];
        }

        // 2. Check forbidden extensions
        if (in_array($extension, $this->config['forbidden_extensions'])) {
            return [
                'valid' => false,
                'error' => "File '{$fileName}' has forbidden extension '{$extension}'"
            ];
        }

        // 3. Check allowed extensions
        if (!in_array($extension, $this->config['allowed_extensions'])) {
            return [
                'valid' => false,
                'error' => "File '{$fileName}' has unsupported extension '{$extension}'"
            ];
        }

        // 4. Check MIME type
        if (!in_array($mimeType, $this->config['allowed_mime_types'])) {
            return [
                'valid' => false,
                'error' => "File '{$fileName}' has unsupported MIME type '{$mimeType}'"
            ];
        }

        // 5. Validate magic bytes (file signature)
        if (!$this->validateMagicBytes($file, $extension)) {
            return [
                'valid' => false,
                'error' => "File '{$fileName}' failed magic byte validation - file may be corrupted or spoofed"
            ];
        }

        // 6. Check for embedded malicious content
        if ($this->containsMaliciousContent($file)) {
            return [
                'valid' => false,
                'error' => "File '{$fileName}' contains potentially malicious content"
            ];
        }

        // 7. Validate file name
        if (!$this->isValidFileName($fileName)) {
            return [
                'valid' => false,
                'error' => "File '{$fileName}' has invalid characters in filename"
            ];
        }

        return ['valid' => true, 'error' => null];
    }

    /**
     * Validate magic bytes (file signature)
     */
    protected function validateMagicBytes($file, string $extension): bool
    {
        if (!isset($this->config['magic_bytes'][$extension])) {
            return true; // Skip validation if no magic bytes defined
        }

        $expectedSignatures = $this->config['magic_bytes'][$extension];
        $fileHandle = fopen($file->getPathname(), 'rb');
        
        if (!$fileHandle) {
            return false;
        }

        $header = fread($fileHandle, 8);
        fclose($fileHandle);

        $headerHex = strtoupper(bin2hex($header));
        $headerSpaced = implode(' ', str_split($headerHex, 2));

        foreach ($expectedSignatures as $signature) {
            if (strpos($headerSpaced, $signature) === 0) {
                return true;
            }
        }

        return false;
    }

    /**
     * Check for malicious content in files
     */
    protected function containsMaliciousContent($file): bool
    {
        $content = file_get_contents($file->getPathname());
        
        // Check for malicious patterns
        $maliciousPatterns = [
            '/<\?php/i',
            '/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/i',
            '/javascript:/i',
            '/vbscript:/i',
            '/eval\s*\(/i',
            '/exec\s*\(/i',
            '/system\s*\(/i',
            '/shell_exec\s*\(/i',
            '/passthru\s*\(/i',
            '/base64_decode\s*\(/i',
        ];

        foreach ($maliciousPatterns as $pattern) {
            if (preg_match($pattern, $content)) {
                return true;
            }
        }

        return false;
    }

    /**
     * Validate filename for security
     */
    protected function isValidFileName(string $fileName): bool
    {
        // Check for path traversal attempts
        if (strpos($fileName, '..') !== false || 
            strpos($fileName, '/') !== false || 
            strpos($fileName, '\\') !== false) {
            return false;
        }

        // Check for null bytes
        if (strpos($fileName, "\0") !== false) {
            return false;
        }

        // Check for control characters
        if (preg_match('/[\x00-\x1F\x7F]/', $fileName)) {
            return false;
        }

        // Check filename length
        if (strlen($fileName) > 255) {
            return false;
        }

        return true;
    }

    /**
     * Process and secure uploaded files
     */
    protected function processUploadedFiles(Request $request): void
    {
        $allFiles = $request->allFiles();

        foreach ($allFiles as $fieldName => $files) {
            $fileArray = is_array($files) ? $files : [$files];
            
            foreach ($fileArray as $file) {
                if ($file && $file->isValid()) {
                    $this->secureFile($file);
                }
            }
        }
    }

    /**
     * Apply security measures to uploaded file
     */
    protected function secureFile($file): void
    {
        // Generate secure filename
        $originalName = $file->getClientOriginalName();
        $extension = $file->getClientOriginalExtension();
        $secureFileName = $this->generateSecureFileName($originalName, $extension);
        
        // Create quarantine directory if it doesn't exist
        $quarantinePath = storage_path('app/quarantine');
        if (!is_dir($quarantinePath)) {
            mkdir($quarantinePath, 0755, true);
        }

        // Move file to quarantine for additional processing
        $quarantineFile = $quarantinePath . '/' . $secureFileName;
        move_uploaded_file($file->getPathname(), $quarantineFile);

        // Store file metadata for tracking
        $this->storeFileMetadata($secureFileName, $originalName, $file);

        Log::info('File quarantined for security processing', [
            'original_name' => $originalName,
            'secure_name' => $secureFileName,
            'size' => $file->getSize(),
            'mime_type' => $file->getMimeType()
        ]);
    }

    /**
     * Generate secure filename
     */
    protected function generateSecureFileName(string $originalName, string $extension): string
    {
        $timestamp = now()->format('Y-m-d_H-i-s');
        $randomString = bin2hex(random_bytes(8));
        $cleanName = preg_replace('/[^a-zA-Z0-9_-]/', '', pathinfo($originalName, PATHINFO_FILENAME));
        $cleanName = substr($cleanName, 0, 50); // Limit length
        
        return "{$timestamp}_{$randomString}_{$cleanName}.{$extension}";
    }

    /**
     * Store file metadata for tracking
     */
    protected function storeFileMetadata(string $secureFileName, string $originalName, $file): void
    {
        $metadata = [
            'original_name' => $originalName,
            'secure_name' => $secureFileName,
            'size' => $file->getSize(),
            'mime_type' => $file->getMimeType(),
            'extension' => $file->getClientOriginalExtension(),
            'uploaded_at' => now()->toDateTimeString(),
            'ip_address' => request()->ip(),
            'user_id' => Auth::id(),
        ];

        // Store in cache for 24 hours
        cache()->put("file_upload:{$secureFileName}", $metadata, 86400);
    }

    /**
     * Log security threat
     */
    protected function logSecurityThreat(Request $request, string $threatType, array $errors): void
    {
        Log::alert('File upload security violation', [
            'threat_type' => $threatType,
            'errors' => $errors,
            'ip' => $request->ip(),
            'user_agent' => $request->userAgent(),
            'url' => $request->fullUrl(),
            'user_id' => Auth::id(),
            'timestamp' => now()->toDateTimeString()
        ]);
    }

    /**
     * Create security response
     */
    protected function createSecurityResponse(string $message, int $status): Response
    {
        return response()->json([
            'error' => 'File Upload Security Violation',
            'message' => $message,
            'status' => $status,
            'timestamp' => now()->toDateTimeString()
        ], $status);
    }
}