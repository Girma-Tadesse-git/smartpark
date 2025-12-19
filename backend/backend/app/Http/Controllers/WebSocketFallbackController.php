<?php

namespace App\Http\Controllers;

use App\Services\WebSocketFallbackService;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Carbon\Carbon;

class WebSocketFallbackController extends Controller
{
    protected $fallbackService;

    public function __construct(WebSocketFallbackService $fallbackService)
    {
        $this->fallbackService = $fallbackService;
    }

    /**
     * Get polling configuration for frontend
     */
    public function getPollingConfig(): JsonResponse
    {
        return response()->json([
            'success' => true,
            'config' => $this->fallbackService->getPollingConfig(),
            'platform_optimizations' => $this->fallbackService->getPlatformOptimizations(),
        ]);
    }

    /**
     * Get reservation updates via polling
     */
    public function getReservationUpdates(Request $request): JsonResponse
    {
        $since = $request->query('since') ? Carbon::parse($request->query('since')) : null;
        
        $events = $this->fallbackService->getEventsForPolling('reservations', $since);
        
        return response()->json([
            'success' => true,
            'updates' => $events,
            'timestamp' => now()->toISOString(),
            'polling' => true,
        ]);
    }

    /**
     * Get slot status updates via polling
     */
    public function getSlotUpdates(Request $request): JsonResponse
    {
        $since = $request->query('since') ? Carbon::parse($request->query('since')) : null;
        
        $events = $this->fallbackService->getEventsForPolling('slots', $since);
        
        return response()->json([
            'success' => true,
            'updates' => $events,
            'timestamp' => now()->toISOString(),
            'polling' => true,
        ]);
    }

    /**
     * Get notification updates via polling
     */
    public function getNotificationUpdates(Request $request): JsonResponse
    {
        $since = $request->query('since') ? Carbon::parse($request->query('since')) : null;
        
        $events = $this->fallbackService->getEventsForPolling('notifications', $since);
        
        return response()->json([
            'success' => true,
            'updates' => $events,
            'timestamp' => now()->toISOString(),
            'polling' => true,
        ]);
    }

    /**
     * Check WebSocket availability
     */
    public function checkWebSocketAvailability(): JsonResponse
    {
        $isAvailable = $this->fallbackService->isWebSocketAvailable();
        
        return response()->json([
            'success' => true,
            'websocket_available' => $isAvailable,
            'fallback_enabled' => !$isAvailable,
            'platform' => $this->fallbackService->getPlatformOptimizations(),
        ]);
    }

    /**
     * Test endpoint for WebSocket fallback
     */
    public function testBroadcast(Request $request): JsonResponse
    {
        $request->validate([
            'channel' => 'required|string',
            'event' => 'required|string',
            'data' => 'array',
        ]);

        $this->fallbackService->broadcast(
            $request->input('channel'),
            $request->input('event'),
            $request->input('data', [])
        );

        return response()->json([
            'success' => true,
            'message' => 'Test broadcast sent',
            'websocket_used' => $this->fallbackService->isWebSocketAvailable(),
        ]);
    }

    /**
     * Get all updates (combined endpoint for efficiency)
     */
    public function getAllUpdates(Request $request): JsonResponse
    {
        $since = $request->query('since') ? Carbon::parse($request->query('since')) : null;
        
        $reservationEvents = $this->fallbackService->getEventsForPolling('reservations', $since);
        $slotEvents = $this->fallbackService->getEventsForPolling('slots', $since);
        $notificationEvents = $this->fallbackService->getEventsForPolling('notifications', $since);
        
        return response()->json([
            'success' => true,
            'updates' => [
                'reservations' => $reservationEvents,
                'slots' => $slotEvents,
                'notifications' => $notificationEvents,
            ],
            'timestamp' => now()->toISOString(),
            'polling' => true,
            'websocket_available' => $this->fallbackService->isWebSocketAvailable(),
        ]);
    }
}