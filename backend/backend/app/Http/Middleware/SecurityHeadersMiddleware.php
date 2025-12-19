<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Symfony\Component\HttpFoundation\Response;

class SecurityHeadersMiddleware
{
    /**
     * Handle an incoming request and add comprehensive security headers
     */
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        // Generate nonce for inline scripts/styles
        $nonce = $this->generateNonce();
        $request->attributes->set('csp-nonce', $nonce);

        // Add comprehensive security headers
        $this->addSecurityHeaders($response, $request, $nonce);
        
        // Log security header application
        $this->logSecurityHeaders($request);

        return $response;
    }

    /**
     * Add all security headers to the response
     */
    protected function addSecurityHeaders(Response $response, Request $request, string $nonce): void
    {
        // Do not special-case storage requests here. Keep global security headers
        // strict. Individual controllers that need to serve public assets should
        // set their own permissive headers on those responses. This avoids
        // weakening site-wide protections and centralizes CORS/CORP control.
        $isStorageRequest = false;

        // Strict Transport Security (HSTS) - Force HTTPS
        if ($request->isSecure() || app()->environment('production')) {
            $response->headers->set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
        }

        // Content Type Options - Prevent MIME sniffing
        $response->headers->set('X-Content-Type-Options', 'nosniff');
        
        // Frame Options - Prevent clickjacking
        $response->headers->set('X-Frame-Options', 'DENY');
        
        // XSS Protection - Enable XSS filtering
        $response->headers->set('X-XSS-Protection', '1; mode=block');
        
        // Referrer Policy - Control referrer information
        $response->headers->set('Referrer-Policy', 'strict-origin-when-cross-origin');
        
        // Permissions Policy - Restrict feature access
        $response->headers->set('Permissions-Policy', 
            'geolocation=(), microphone=(), camera=(), payment=(), usb=(), ' .
            'magnetometer=(), gyroscope=(), speaker=(), vibrate=(), fullscreen=()'
        );
        
        // Cross-Origin policies - only set them if not already provided by
        // the controller/handler. This allows endpoints like our proxied image
        // server to emit permissive headers without being overwritten.
        if (!$response->headers->has('Cross-Origin-Embedder-Policy')) {
            $response->headers->set('Cross-Origin-Embedder-Policy', 'require-corp');
        }

        if (!$response->headers->has('Cross-Origin-Opener-Policy')) {
            $response->headers->set('Cross-Origin-Opener-Policy', 'same-origin');
        }

        if (!$response->headers->has('Cross-Origin-Resource-Policy')) {
            $response->headers->set('Cross-Origin-Resource-Policy', 'same-origin');
        }
        
        // Content Security Policy - Comprehensive CSP
        $this->setContentSecurityPolicy($response, $request, $nonce);
        
        // Security headers for API responses
        if ($request->is('api/*')) {
            $response->headers->set('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
            $response->headers->set('Pragma', 'no-cache');
            $response->headers->set('Expires', 'Thu, 01 Jan 1970 00:00:00 GMT');
        }

        // Remove server information
        $response->headers->remove('Server');
        $response->headers->remove('X-Powered-By');
    }

    /**
     * Set comprehensive Content Security Policy
     */
    protected function setContentSecurityPolicy(Response $response, Request $request, string $nonce): void
    {
        $isProduction = app()->environment('production');
        $isApi = $request->is('api/*');
        
        if ($isApi) {
            // Strict CSP for API endpoints
            $csp = "default-src 'none'; " .
                   "frame-ancestors 'none'; " .
                   "base-uri 'self';";
        } else {
            // CSP for web pages
            $allowedDomains = $this->getAllowedDomains();
            
            $csp = "default-src 'self'; " .
                   "script-src 'self' 'nonce-{$nonce}' {$allowedDomains['script']}; " .
                   "style-src 'self' 'nonce-{$nonce}' {$allowedDomains['style']}; " .
                   "img-src 'self' data: https: {$allowedDomains['img']}; " .
                   "font-src 'self' {$allowedDomains['font']}; " .
                   "connect-src 'self' {$allowedDomains['connect']}; " .
                   "media-src 'self'; " .
                   "object-src 'none'; " .
                   "child-src 'none'; " .
                   "frame-src 'none'; " .
                   "worker-src 'self'; " .
                   "manifest-src 'self'; " .
                   "form-action 'self'; " .
                   "frame-ancestors 'none'; " .
                   "base-uri 'self'; " .
                   "upgrade-insecure-requests;";
        }
        
        // Add report directive if not in production
        if (!$isProduction) {
            $csp .= ' report-uri /api/csp-report;';
        }
        
        $response->headers->set('Content-Security-Policy', $csp);
        
        // Also set CSP in report-only mode for monitoring
        if (!$isProduction) {
            $response->headers->set('Content-Security-Policy-Report-Only', $csp);
        }
    }

    /**
     * Get allowed domains for CSP
     */
    protected function getAllowedDomains(): array
    {
        $frontendUrl = env('FRONTEND_URL', 'http://localhost:3000');
        $wsUrl = env('REVERB_HOST', 'localhost:6001');
        
        return [
            'script' => "https://cdnjs.cloudflare.com",
            'style' => "https://fonts.googleapis.com https://cdnjs.cloudflare.com",
            'img' => "https: data:",
            'font' => "https://fonts.gstatic.com",
            'connect' => "{$frontendUrl} ws://{$wsUrl} wss://{$wsUrl}"
        ];
    }

    /**
     * Generate cryptographically secure nonce
     */
    protected function generateNonce(): string
    {
        return base64_encode(random_bytes(16));
    }

    /**
     * Log security header application for monitoring
     */
    protected function logSecurityHeaders(Request $request): void
    {
        // Only log in debug mode to avoid log spam
        if (config('app.debug')) {
            Log::debug('Security headers applied', [
                'url' => $request->fullUrl(),
                'ip' => $request->ip(),
                'user_agent' => $request->userAgent(),
                'timestamp' => now()->toDateTimeString()
            ]);
        }
    }
}