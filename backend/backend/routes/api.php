<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\MonitoringController;
use App\Http\Controllers\WebSocketFallbackController;
use App\Http\Controllers\UserController;
use App\Http\Controllers\CarController;
use Laravel\Sanctum\HasApiTokens;
use App\Http\Controllers\ParkingSlotController;
use App\Http\Controllers\CheckinsController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\SlotController;
use App\Http\Controllers\ReservationController;
use App\Http\Controllers\ParkingPriceController;
use App\Http\Controllers\PaymentController;
use App\Http\Controllers\CustomerController;
use App\Http\Controllers\AdminController;
use App\Http\Controllers\ReportsController;
use App\Http\Controllers\ContactController;

/*
|--------------------------------------------------------------------------
| API Routes
|--------------------------------------------------------------------------
|
| Here is where you can register API routes for your application. These
| routes are loaded by the RouteServiceProvider and all of them will
| be assigned to the "api" middleware group. Make something great!
|
*/

// ============================================================================
// PUBLIC ROUTES (No Authentication Required)
// ============================================================================

// Health check endpoint for Railway
Route::get('/health', function () {
    return response()->json([
        'status' => 'healthy',
        'message' => 'Smart Parking System API is running',
        'timestamp' => now()->toDateTimeString(),
        'database' => 'connected'
    ]);
});

// Test route to verify API is working
Route::get('/test', function () {
    return response()->json([
        'status' => 'success',
        'message' => 'API is working correctly',
        'timestamp' => now()->toDateTimeString()
    ]);
});

// Test route to check car-customer relationship
Route::get('/test-cars', function () {
    $cars = \App\Models\Car::with('customer')->get();
    return response()->json([
        'cars_count' => $cars->count(),
        'cars' => $cars->map(function($car) {
            return [
                'plate_number' => $car->plate_number,
                'make' => $car->make,
                'model' => $car->model,
                'customer' => $car->customer ? [
                    'full_name' => $car->customer->full_name,
                    'phone' => $car->customer->phone
                ] : null
            ];
        })
    ]);
});

// Test route for user update debugging
Route::post('/test-user-update', function (Request $request) {
    return response()->json([
        'status' => 'success',
        'message' => 'Test user update endpoint reached',
        'received_data' => $request->all(),
        'timestamp' => now()->toDateTimeString()
    ]);
});

// Debug route to test auth
Route::middleware(['auth:sanctum'])->get('/debug-auth', function (Request $request) {
    $user = $request->user();
    return response()->json([
        'authenticated' => $user ? true : false,
        'user_type' => $user ? get_class($user) : null,
        'user_id' => $user ? $user->id : null,
        'user_role' => $user && isset($user->role) ? $user->role : null,
    ]);
});

Route::get('/home', function () {
    return response()->json([
        'message' => 'Hello World'
    ]);
});

// ============================================================================
// AUTHENTICATION ROUTES (Public)
// ============================================================================

// Login route (public) - with rate limiting
Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:5,1');

// Password reset routes (public) - with rate limiting
Route::post('/forgot-password', [AuthController::class, 'forgotPassword'])->middleware('throttle:3,1');
Route::post('/reset-password', [AuthController::class, 'resetPassword'])->middleware('throttle:5,1');

// Customer registration (public)
Route::post('/customers/register', [CustomerController::class, 'register']);
Route::post('/customer/register', [CustomerController::class, 'register']);

// Customer lookup by plate number (public for reports)
Route::get('/customer-by-plate/{plateNumber}', [CustomerController::class, 'getByPlateNumber']);
 Route::get('/parking-slots', [ParkingSlotController::class, 'getAllParkingSlots']);
 Route::get('/parking-slots/locations', [ParkingSlotController::class, 'getLocations']);
 Route::get('/parking-slots/top-checkins', [ParkingSlotController::class, 'topCheckedInAreas']);
 Route::post('/slots/parking-slot-id', [SlotController::class, 'getslotbyparkingslotid']);
  Route::post('/parking-slots/area/car-owner', [ParkingSlotController::class, 'findparkingareaforcarowner']);

// Public endpoint to view parking slot image metadata and URL
Route::post('/parking-slots/{id}/view-image', [ParkingSlotController::class, 'viewImage']);

// Public proxied endpoint to serve parking slot images with proper headers
Route::get('/storage/parking-slots/{filename}', [ParkingSlotController::class, 'serveImage']);

// Public endpoint to resend registration email for a car by plate number
Route::post('/cars/{plateNumber}/resend-registration-email', [CarController::class, 'resendRegistrationEmail']);

// Diagnostic route: attempt to send a test registration email (returns exception message on failure)
Route::post('/test-send-mail', [CarController::class, 'testSendMail']);

// Car verification (public for customer reservations)
Route::post('/cars/verify-car', [CarController::class, 'verifyCar']);

// Contact form (public)
Route::post('/contact', [ContactController::class, 'sendMessage'])->middleware('throttle:5,1');

// Monitoring endpoints (public for health checks)
Route::get('/health', [MonitoringController::class, 'health']);
Route::get('/monitoring/health', [MonitoringController::class, 'health']);
Route::get('/monitoring/resources', [MonitoringController::class, 'resources']);
Route::get('/monitoring/dashboard', [MonitoringController::class, 'dashboard']);
Route::get('/monitoring/free-tier', [MonitoringController::class, 'freeTierUsage']);
Route::get('/monitoring/test', [MonitoringController::class, 'test']);
Route::post('/monitoring/metrics', [MonitoringController::class, 'recordMetric']);

// WebSocket Fallback endpoints (public for real-time updates)
Route::get('/websocket/config', [WebSocketFallbackController::class, 'getPollingConfig']);
Route::get('/websocket/check', [WebSocketFallbackController::class, 'checkWebSocketAvailability']);
Route::get('/updates/reservations', [WebSocketFallbackController::class, 'getReservationUpdates']);
Route::get('/updates/slots', [WebSocketFallbackController::class, 'getSlotUpdates']);
Route::get('/updates/notifications', [WebSocketFallbackController::class, 'getNotificationUpdates']);
Route::get('/updates/all', [WebSocketFallbackController::class, 'getAllUpdates']);

// Reservation endpoints (public for customer reservations)
Route::get('/prices/reservation', [ParkingPriceController::class, 'getReservationPrice']);
Route::post('/payment/reservation', [PaymentController::class, 'payForReservation']);
Route::post('/reservations/make', [ReservationController::class, 'makeReservation']);
    

// ============================================================================
// AUTHENTICATED ROUTES (Require Valid Token)
// ============================================================================

Route::middleware(['auth:sanctum'])->group(function () {
    
    // Get current authenticated user
    Route::get('/user', function (Request $request) {
        return $request->user();
    });
    
    // Authentication management
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::post('/logout-all', [AuthController::class, 'logoutAll']);
    Route::get('/me', [AuthController::class, 'me']);
    Route::post('/refresh', [AuthController::class, 'refresh']);
     


    // ========================================================================
    // ADMIN ONLY ROUTES
    // ========================================================================
    
    Route::middleware(['admin'])->group(function () {
        // User Management (Admin only)
        Route::get('/users', [UserController::class, 'index']);
        Route::post('/users', [UserController::class, 'store']);
        Route::post('/users/update', [UserController::class, 'update']);
        //Route::get('/users/{id}/edit', [UserController::class, 'update']);
        Route::post('/users/count', [UserController::class, 'countAllusers']);
        Route::post('/users/active/count', [UserController::class, 'countActiveusers']);
        Route::post('/users/agents/count', [UserController::class, 'countAgents']);
       
        // Admin analytics
        Route::post('/admin/customer-checkin-activity', [AdminController::class, 'getCustomerCheckinActivity']);
        Route::post('/admin/customer-reservation-activity', [AdminController::class, 'getCustomerReservationActivity']);
        
        // System-wide statistics
        Route::get('/parking-slots/total/count', [ParkingSlotController::class, 'countTotalParkingSlots']);
        Route::get('/parking-slots/available/count', [ParkingSlotController::class, 'countAvailableParkingSlots']);
       
        
        // Price management (Admin only)
        Route::post('/prices/reservationAndHourly/set', [ParkingPriceController::class, 'setReservationAndHourlyPrice']);
        Route::put('/prices/reservation/update', [ParkingPriceController::class, 'updateReservationPrice']);
        Route::put('/prices/hourly/update', [ParkingPriceController::class, 'updateHourlyPrice']);
        Route::post('/revenue/by-area', [ParkingPriceController::class, 'revenueByArea']);
    });

    // ========================================================================
    // ADMIN OR AGENT ROUTES
    // ========================================================================
    
    Route::middleware(['admin.or.agent'])->group(function () {
         // Price management (Admin only)
        Route::post('/prices/reservationAndHourly/set', [ParkingPriceController::class, 'setReservationAndHourlyPrice']);
        Route::put('/prices/reservation/update', [ParkingPriceController::class, 'updateReservationPrice']);
        Route::put('/prices/hourly/update', [ParkingPriceController::class, 'updateHourlyPrice']);
        Route::post('/revenue/by-area', [ParkingPriceController::class, 'revenueByArea']);
   
        // User search and basic info (Admin and Agent)
        Route::get('/users/search', [UserController::class, 'search']);
        Route::post('/users/find', [UserController::class, 'show']);
        Route::get('/users/agents/search', [UserController::class, 'searchAgents']);
        
        // Parking Slot Management
       
        Route::post('/parking-slots', [ParkingSlotController::class, 'store']);
        Route::post('/parking-slots/agent', [ParkingSlotController::class, 'getAgentParkingSlots']);
        Route::post('/parking-slots/update', [ParkingSlotController::class, 'updateParkingSlot']);
        Route::post('/parking-slots/area', [ParkingSlotController::class, 'findparkingarea']);
        Route::post('/parking-slots/area/parking-slot-id', [ParkingSlotController::class, 'findparkingareausingparkingslotid']);
        
    // Image management for parking slots (add/update remain protected)
    Route::post('/parking-slots/{id}/add-image', [ParkingSlotController::class, 'addImage']);
    Route::post('/parking-slots/{id}/update-image', [ParkingSlotController::class, 'updateImage']);
    // NOTE: view-image is intentionally left out from auth-protected routes so
    // the frontend can fetch image metadata/URLs without requiring authentication.
        
        // Car Management
        Route::post('/cars', [CarController::class, 'store']);
        Route::get('/cars/search', [CarController::class, 'search']);
        Route::get('/cars/autocomplete', [CarController::class, 'autocomplete']);
        Route::put('/cars/{plateNumber}', [CarController::class, 'update']);
        Route::delete('/cars/{plateNumber}', [CarController::class, 'destroy']);
        Route::get('/cars', [CarController::class, 'index']);
        
        // Check-in/Check-out Management
        Route::post('/check-ins', [CheckinsController::class, 'checkIn']);
        Route::post('/check-outs', [CheckinsController::class, 'checkOut']);
        Route::post('/today/check-ins', [CheckinsController::class, 'todayCheckIns']);
        Route::post('/agent/slots/report', [CheckinsController::class, 'reportByDate']);
        Route::post('/cars/in-checkins', [CheckinsController::class, 'findcar']);
        Route::get('/slot-checkin/{slotId}', [CheckinsController::class, 'getSlotCheckIn']);
        Route::post('/check-ins/car-activity', [CheckinsController::class, 'getCarActivity']);
        
        // Slot Management
        Route::post('/agent/slots', [SlotController::class, 'getAgentSlots']);
        Route::post('/slots', [SlotController::class, 'registerSlot']);
        Route::get('/slots/total', [SlotController::class, 'totalSlots']);
        Route::post('/slots/update-status', [SlotController::class, 'UpdateSlotStatus']);
        
        Route::post('/slots/available/count', [SlotController::class, 'availableslots']);
        Route::post('/slots/search-areas', [SlotController::class, 'searchAgentParkingAreas']);
        
        // Reservation Management
        Route::post('/reservations/cancel/agent', [ReservationController::class, 'cancelReservationByAgent']);
        Route::post('/check-in/from-reservation', [ReservationController::class, 'checkInByReservation']);
        Route::post('/reservations/agent-report', [ReservationController::class, 'getAgentReservationReport']);
        Route::post('/reservations/agent/active', [ReservationController::class, 'getActiveReservationsByAgent']);
        Route::post('/reservations/agent/all', [ReservationController::class, 'getAllReservationsByAgent']);
        Route::post('/reservations/report', [ReservationController::class, 'reservationReport']);
        Route::post('/reservations/customer-activity', [ReservationController::class, 'getCustomerReservationActivity']);
        
        // Payment Management
        Route::post('/payment/check-in', [PaymentController::class, 'payForCheckIn']);
        Route::post('/payments/report', [PaymentController::class, 'paymentReport']);
        Route::post('/payments/today/revenue', [PaymentController::class, 'todayPaymentReport']);
        Route::post('/payments/agent/revenue-analytics', [PaymentController::class, 'getAgentRevenueAnalytics']);
        
        // Customer lookup for reports
        Route::post('/customers/get-by-plate', [CustomerController::class, 'getByPlate']);
        
        // Price viewing (Agent can view, not modify)
        Route::get('/prices/hourly', [ParkingPriceController::class, 'getHourlyPrice']);
        Route::post('/price/agent/viewprice', [ParkingPriceController::class, 'AgentreservationAndHourlyPrice']);
    });

    // ========================================================================
    // CUSTOMER ONLY ROUTES
    // ========================================================================
    
    Route::middleware(['customer'])->group(function () {
        // Customer-specific routes
        Route::post('/customers/get-by-phone', [CustomerController::class, 'getByPhone']);
        Route::post('/customers/get-by-plate', [CustomerController::class, 'getByPlate']);
        Route::post('/customer/car-activity', [CustomerController::class, 'getCarCheckInActivity']);
        Route::post('/customer/reservation-activity', [CustomerController::class, 'getReservationActivity']);
        
        // Customer can view parking areas for booking
       });

    // ========================================================================
    // REPORTS ROUTES (Agent and Admin only)
    // ========================================================================
    
    Route::middleware(['reports'])->prefix('reports')->group(function () {
        // Reservation Reports
        Route::post('/reservations/agent', [ReportsController::class, 'getActiveReservationsByAgent']);
        
        // Check-in Reports
        Route::post('/checkins', [ReportsController::class, 'getCheckInReport']);
        
        // Payment Reports
        Route::post('/payments', [ReportsController::class, 'getPaymentReport']);
        
        // Dashboard Report (combines all reports)
        Route::post('/dashboard', [ReportsController::class, 'getDashboardReport']);
    });

    // ========================================================================
    // MIXED ACCESS ROUTES (Both Admin/Agent and Customer can access)
    // ========================================================================
    
    // These routes can be accessed by both user types but with different data scope
    // The controllers should handle the logic based on user type
    
});

// ========================================================================
// PUBLIC ROUTES (No authentication required)
// ========================================================================

// Owner reservation cancellation (using plate number + unique number as authentication)
Route::post('/reservations/cancel', [ReservationController::class, 'cancelReservation']);

