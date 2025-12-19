<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        channels: __DIR__.'/../routes/channels.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware) {
        // Register custom middleware aliases
        $middleware->alias([
            'admin' => \App\Http\Middleware\AdminMiddleware::class,
            'agent' => \App\Http\Middleware\AgentMiddleware::class,
            'agent.only' => \App\Http\Middleware\AgentOnlyMiddleware::class,
            'customer' => \App\Http\Middleware\CustomerMiddleware::class,
            'admin.or.agent' => \App\Http\Middleware\AdminOrAgentMiddleware::class,
            'customer.or.agent' => \App\Http\Middleware\CustomerOrAgentMiddleware::class,
            'all.roles' => \App\Http\Middleware\AllRolesMiddleware::class,
            'reports' => \App\Http\Middleware\ReportsMiddleware::class,
            'security.headers' => \App\Http\Middleware\SecurityHeadersMiddleware::class,
            'security.log' => \App\Http\Middleware\LogSecurityEventsMiddleware::class,
            // Enhanced security middleware
            'enhanced.rate.limit' => \App\Http\Middleware\EnhancedRateLimitingMiddleware::class,
            'input.validation' => \App\Http\Middleware\InputValidationMiddleware::class,
            'token.security' => \App\Http\Middleware\TokenSecurityMiddleware::class,
            'file.security' => \App\Http\Middleware\FileUploadSecurityMiddleware::class,
        ]);

        // Apply security middleware globally
        $middleware->append([
            \App\Http\Middleware\SecurityHeadersMiddleware::class,
            \App\Http\Middleware\LogSecurityEventsMiddleware::class,
        ]);

        // Apply enhanced security middleware to API routes
        $middleware->appendToGroup('api', [
            \App\Http\Middleware\EnhancedRateLimitingMiddleware::class,
            \App\Http\Middleware\InputValidationMiddleware::class,
            \App\Http\Middleware\TokenSecurityMiddleware::class,
        ]);

        // Apply file security middleware to specific routes
        $middleware->appendToGroup('file-upload', [
            \App\Http\Middleware\FileUploadSecurityMiddleware::class,
        ]);

        // Configure API authentication to return JSON responses
        $middleware->redirectGuestsTo(fn () => null);
    })
    ->withExceptions(function (Exceptions $exceptions) {
        $exceptions->render(function (\Illuminate\Auth\AuthenticationException $e, $request) {
            if ($request->is('api/*')) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Authentication required'
                ], 401);
            }
        });
    })->create();
