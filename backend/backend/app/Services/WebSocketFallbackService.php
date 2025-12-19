<?php

namespace App\Services;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Carbon\Carbon;

class WebSocketFallbackService
{
    protected $config;
    protected $isWebSocketAvailable = null;

    public function __construct()
    {
        $this->config = config('websocket-fallback');
    }

    /**
     * Check if WebSocket is available and working
     */
    public function isWebSocketAvailable(): bool
    {
        if ($this->isWebSocketAvailable !== null) {
            return $this->isWebSocketAvailable;
        }

        // Check if we're on a platform that doesn't support WebSockets
        if ($this->isPlatformWebSocketUnsupported()) {
            $this->isWebSocketAvailable = false;
            return false;
        }

        // Try to detect WebSocket availability
        $cacheKey = 'websocket_availability_check';
        $available = Cache::remember($cacheKey, 300, function () {
            return $this->detectWebSocketAvailability();
        });

        $this->isWebSocketAvailable = $available;
        return $available;
    }

    /**
     * Check if current platform supports WebSockets
     */
    protected function isPlatformWebSocketUnsupported(): bool
    {
        // Detect platform from environment variables
        if (env('VERCEL')) {
            return true; // Vercel doesn't support WebSockets
        }

        if (env('NETLIFY')) {
            return true; // Netlify doesn't support WebSockets
        }

        // Check if explicitly disabled
        if (env('WEBSOCKET_DISABLED', false)) {
            return true;
        }

        return false;
    }

    /**
     * Attempt to detect WebSocket availability
     */
    protected function detectWebSocketAvailability(): bool
    {
        try {
            // For free tiers, assume WebSocket is not available
            // This forces the system to use polling which is more reliable
            if (env('APP_ENV') === 'production' && $this->config['free_tier']['reduce_frequency']) {
                return false;
            }

            // In development, check if Reverb is actually running
            if (env('APP_ENV') === 'local') {
                $reverbHost = env('REVERB_HOST', '127.0.0.1');
                $reverbPort = env('REVERB_PORT', 6001);
                
                $connection = @fsockopen($reverbHost, $reverbPort, $errno, $errstr, 2);
                if ($connection) {
                    fclose($connection);
                    return true;
                }
            }

            return false;
        } catch (\Exception $e) {
            Log::warning('WebSocket availability check failed', ['error' => $e->getMessage()]);
            return false;
        }
    }

    /**
     * Store an event for polling retrieval
     */
    public function storeEventForPolling(string $channel, string $event, array $data): void
    {
        if (!$this->config['polling']['enabled']) {
            return;
        }

        try {
            $tableName = $this->config['broadcast_fallback']['table'];
            
            // Ensure the table exists
            if (!$this->ensureBroadcastEventsTableExists()) {
                return;
            }

            DB::table($tableName)->insert([
                'channel' => $channel,
                'event' => $event,
                'data' => json_encode($data),
                'created_at' => now(),
                'expires_at' => now()->addHours($this->config['broadcast_fallback']['retention_hours']),
            ]);

            // Clean up old events
            $this->cleanupOldEvents();

        } catch (\Exception $e) {
            Log::error('Failed to store event for polling', [
                'channel' => $channel,
                'event' => $event,
                'error' => $e->getMessage()
            ]);
        }
    }

    /**
     * Get events for polling
     */
    public function getEventsForPolling(string $channel, ?Carbon $since = null): array
    {
        if (!$this->config['polling']['enabled']) {
            return [];
        }

        try {
            $tableName = $this->config['broadcast_fallback']['table'];
            
            if (!$this->ensureBroadcastEventsTableExists()) {
                return [];
            }

            $query = DB::table($tableName)
                ->where('channel', $channel)
                ->where('expires_at', '>', now())
                ->orderBy('created_at', 'desc')
                ->limit($this->config['broadcast_fallback']['max_events_per_poll']);

            if ($since) {
                $query->where('created_at', '>', $since);
            }

            $events = $query->get();

            return $events->map(function ($event) {
                return [
                    'channel' => $event->channel,
                    'event' => $event->event,
                    'data' => json_decode($event->data, true),
                    'timestamp' => $event->created_at,
                ];
            })->toArray();

        } catch (\Exception $e) {
            Log::error('Failed to get events for polling', [
                'channel' => $channel,
                'error' => $e->getMessage()
            ]);
            return [];
        }
    }

    /**
     * Ensure the broadcast events table exists
     */
    protected function ensureBroadcastEventsTableExists(): bool
    {
        try {
            $tableName = $this->config['broadcast_fallback']['table'];
            
            if (!DB::getSchemaBuilder()->hasTable($tableName)) {
                DB::getSchemaBuilder()->create($tableName, function ($table) {
                    $table->id();
                    $table->string('channel');
                    $table->string('event');
                    $table->text('data');
                    $table->timestamp('created_at');
                    $table->timestamp('expires_at');
                    
                    $table->index(['channel', 'created_at']);
                    $table->index('expires_at');
                });
            }

            return true;
        } catch (\Exception $e) {
            Log::error('Failed to create broadcast events table', ['error' => $e->getMessage()]);
            return false;
        }
    }

    /**
     * Clean up old events
     */
    protected function cleanupOldEvents(): void
    {
        try {
            $tableName = $this->config['broadcast_fallback']['table'];
            
            DB::table($tableName)
                ->where('expires_at', '<', now())
                ->delete();

        } catch (\Exception $e) {
            Log::warning('Failed to cleanup old broadcast events', ['error' => $e->getMessage()]);
        }
    }

    /**
     * Get polling configuration for frontend
     */
    public function getPollingConfig(): array
    {
        return [
            'enabled' => !$this->isWebSocketAvailable(),
            'interval' => $this->config['polling']['interval'],
            'max_retries' => $this->config['polling']['max_retries'],
            'timeout' => $this->config['polling']['timeout'],
            'endpoints' => $this->config['polling']['endpoints'],
            'notification_types' => $this->config['notification_types'],
        ];
    }

    /**
     * Broadcast an event (with fallback)
     */
    public function broadcast(string $channel, string $event, array $data): void
    {
        if ($this->isWebSocketAvailable()) {
            // Try WebSocket first
            try {
                broadcast(new \Illuminate\Broadcasting\BroadcastEvent($event, $data))->toOthers();
                return;
            } catch (\Exception $e) {
                Log::warning('WebSocket broadcast failed, falling back to polling', [
                    'error' => $e->getMessage()
                ]);
            }
        }

        // Fallback to polling storage
        $this->storeEventForPolling($channel, $event, $data);
    }

    /**
     * Get platform-specific optimizations
     */
    public function getPlatformOptimizations(): array
    {
        $platform = $this->detectPlatform();
        
        return $this->config['platforms'][$platform] ?? [
            'websocket_support' => false,
            'polling_preferred' => true,
        ];
    }

    /**
     * Detect current hosting platform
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