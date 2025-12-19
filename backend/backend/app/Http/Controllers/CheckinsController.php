<?php

namespace App\Http\Controllers;
use App\Models\ParkingSlot;
use App\Models\CheckIn; 
use App\Models\Car;
use App\Models\User;
use App\Models\Slot;
use App\Models\ParkingPrice;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

use Carbon\Carbon;
        
class CheckinsController extends Controller
{
    public function checkIn(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'car_id' => 'required|exists:cars,plate_number',
            'slot_id' => 'required|exists:slots,id'
        ]);

        // Convert plate number to uppercase for consistency
        $validated['car_id'] = strtoupper(trim($validated['car_id']));

        try {
            DB::beginTransaction();

            // Find the slot
            $slot = Slot::findOrFail($validated['slot_id']);

            // Check if parking prices are set for this parking area
            $parkingPrice = ParkingPrice::where('parking_slot_id', $slot->parking_slot_id)->first();
            if (!$parkingPrice || !$parkingPrice->price_per_hour) {
                return response()->json([
                    'message' => 'Parking prices are not set for this parking area. set before checking in.',
                    'error_code' => 'PRICING_NOT_SET'
                ], 422);
            }

            // Validate that the price is reasonable (greater than 0)
            if ($parkingPrice->price_per_hour <= 0) {
                return response()->json([
                    'message' => 'Invalid parking price configuration. Price must be greater than 0.',
                    'error_code' => 'INVALID_PRICING'
                ], 422);
            }

            // Check if slot is reserved
            if ($slot->status === 'reserved') {
                return response()->json([
                    'message' => 'This slot is reserved. Please use the reservation flow.',
                ], 400);
            }

            // Check if slot is occupied
            if ($slot->status === 'occupied') {
                return response()->json([
                    'message' => 'This slot is occupied.',
                ], 400);
            }
            

            // Check for active reservation for this slot
            $activeReservation = \App\Models\Reservation::where('slot_id', $slot->id)
                ->where('status', 'active')
                ->first();
            if ($activeReservation) {
                // If reservation exists, only allow check-in if car matches reservation
                if ($activeReservation->plate_number !== $validated['car_id']) {
                    return response()->json([
                        'message' => 'Slot is reserved for another car. Please use the reservation flow.',
                    ], 400);
                }
            }

            // Prevent double booking: check if car is already checked in (no check_out_time)
            $alreadyCheckedIn = CheckIn::where('car_id', $validated['car_id'])
                ->whereNull('check_out_time')
                ->exists();
            if ($alreadyCheckedIn) {
                return response()->json([
                    'message' => 'This car is already checked in. Please check out before checking in again.',
                ], 400);
            }

            // Create check-in record
            $checkIn = CheckIn::create([
                'car_id' => $validated['car_id'],
                'slot_id' => $slot->id,
                'check_in_time' => Carbon::now(),
                'has_check_in' => true
            ]);
            $slot->update(['status' => 'occupied']);

            // If there was an active reservation for this car, mark it as checked_in
            if ($activeReservation && $activeReservation->plate_number === $validated['car_id']) {
                $activeReservation->status = 'checked_in';
                $activeReservation->save();
            }

            DB::commit();

            return response()->json([
                'message' => 'Check-in successful',
                'check_in' => $checkIn,
                'check_in_time' => $checkIn->check_in_time->toDateTimeString()
            ], 201);

        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json([
                'message' => 'Check-in failed',
                'error' => $e->getMessage(),
            ], 500);
        }
    }
    
    
    /**
     * Pre-process checkout information to ensure accurate time calculations
     * 
     * @param int $slotId
     * @return array|null
     */
    private function pre_checkout_processor($slotId)
    {
        try {
            // Find the slot
            $slot = Slot::findOrFail($slotId);
            
            // Find active check-in record for this slot (not yet checked out)
            $checkIn = CheckIn::where('slot_id', $slot->id)
                            ->whereNull('check_out_time')
                            ->orderBy('check_in_time', 'desc')
                            ->firstOrFail();
            
            // Get precise check-in time
            $checkInTime = $checkIn->check_in_time;
            $now = Carbon::now();
            
            // Calculate duration with precision
            $durationSeconds = $now->diffInSeconds($checkInTime);
            $durationHours = $durationSeconds / 3600;
            
            // Format duration in HH:MM:SS
            $hours = floor($durationHours);
            $minutes = floor(($durationHours - $hours) * 60);
            $seconds = floor(($durationHours * 3600) - ($hours * 3600) - ($minutes * 60));
            $formattedDuration = sprintf('%02d:%02d:%02d', $hours, $minutes, $seconds);
            
            // Fetch price_per_hour from ParkingPrice for this slot's parking_slot_id
            $parkingPrice = \App\Models\ParkingPrice::where('parking_slot_id', $slot->parking_slot_id)->first();
            if (!$parkingPrice || !$parkingPrice->price_per_hour) {
                return null; // Price not defined
            }
            
            $ratePerHour = $parkingPrice->price_per_hour;
            $fee = round($durationHours * $ratePerHour, 2);
            
            return [
                'slot' => $slot,
                'check_in' => $checkIn,
                'check_in_time' => $checkInTime,
                'check_out_time' => $now,
                'duration_seconds' => $durationSeconds,
                'duration_hours' => round($durationHours, 2),
                'duration_hms' => $formattedDuration,
                'rate_per_hour' => $ratePerHour,
                'fee' => $fee
            ];
        } catch (\Exception $e) {
            return null;
        }
    }
    
    public function checkOut(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'slot_id' => 'required|exists:slots,id',
            'payment_confirmed' => 'required|boolean',
        ]);

        try {
            DB::beginTransaction();
            
            // Use the pre-checkout processor to get accurate time calculations
            $checkoutData = $this->pre_checkout_processor($validated['slot_id']);
            
            if (!$checkoutData) {
                return response()->json([
                    'message' => 'Failed to process checkout information',
                ], 422);
            }
            
            $slot = $checkoutData['slot'];
            $checkIn = $checkoutData['check_in'];
            
            // If payment is not confirmed, just return the fee and duration for confirmation
            if (!$validated['payment_confirmed']) {
                DB::rollBack(); // No changes yet
                return response()->json([
                    'message' => 'Payment confirmation required',
                    'duration_hours' => $checkoutData['duration_hours'],
                    'duration_hms' => $checkoutData['duration_hms'],
                    'fee' => $checkoutData['fee'],
                    'rate_per_hour' => $checkoutData['rate_per_hour'],
                    'check_in_id' => $checkIn->id,
                    'slot_number' => $slot->slot_number,
                    'check_in_time' => $checkIn->check_in_time->toDateTimeString(),
                ], 200);
            }

            // Update check-out time with current timestamp
            $checkInId = $checkIn->id;
            $originalCheckInTime = $checkIn->check_in_time;
            
            // Always ensure checkout time is at least 1 second after check-in time
            $currentTime = Carbon::now();
            if ($currentTime->timestamp <= $originalCheckInTime->timestamp) {
                $currentTime = $originalCheckInTime->copy()->addSecond();
            }
            
            // Update the checkout time using Eloquent
            $checkIn->check_out_time = $currentTime;
            $checkIn->save();
            
            // Verify the update was successful
            if (!$checkIn->check_out_time) {
                throw new \Exception('Failed to update checkout time');
            }

            // Mark the slot as free
            $slot->update(['status' => 'free']);

            DB::commit();

            // Recalculate duration and fee with the actual checkout time
            $actualCheckoutTime = $checkIn->check_out_time;
            $actualDurationSeconds = $actualCheckoutTime->diffInSeconds($checkIn->check_in_time);
            $actualDurationHours = $actualDurationSeconds / 3600;
            $actualFee = round($actualDurationHours * $checkoutData['rate_per_hour'], 2);
            
            // Format actual duration in HH:MM:SS
            $hours = floor($actualDurationHours);
            $minutes = floor(($actualDurationHours - $hours) * 60);
            $seconds = floor(($actualDurationHours * 3600) - ($hours * 3600) - ($minutes * 60));
            $actualFormattedDuration = sprintf('%02d:%02d:%02d', $hours, $minutes, $seconds);

            return response()->json([
                'message' => 'Check-out successful',
                'check_in' => $checkIn,
                'check_out_time' => $checkIn->check_out_time->toDateTimeString(),
                'check_in_id' => $checkIn->id,
                'slot_number' => $slot->slot_number,
                'duration_hours' => round($actualDurationHours, 2),
                'duration_hms' => $actualFormattedDuration,
                'fee' => $actualFee,
                'rate_per_hour' => $checkoutData['rate_per_hour'],
            ]);
        } catch (\Exception $e) {
            DB::rollBack();

            if ($e instanceof \Illuminate\Database\Eloquent\ModelNotFoundException) {
                return response()->json([
                    'message' => 'Check-in record not found'
                ], 404);
            }

            // Log the full error for debugging
            \Log::error('Checkout failed', [
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
                'slot_id' => $validated['slot_id'] ?? 'unknown',
                'payment_confirmed' => $validated['payment_confirmed'] ?? 'unknown'
            ]);

            return response()->json([
                'message' => 'Check-out failed',
                'error' => $e->getMessage(),
                'debug_info' => [
                    'slot_id' => $validated['slot_id'] ?? 'unknown',
                    'payment_confirmed' => $validated['payment_confirmed'] ?? 'unknown',
                    'line' => $e->getLine(),
                    'file' => basename($e->getFile())
                ]
            ], 500);
        }
    }

    
    /**
     * Check if a car with the given plate number is already checked in
     * Used to prevent a car from checking in twice without checking out first
     * 
     * @param Request $request
     * @return JsonResponse
     */
    public function findcar(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'plate_number' => 'required|string',
        ]);
        
        // First check if the car exists in the cars table
        $carExists = \App\Models\Car::where('plate_number', $validated['plate_number'])->exists();
        if (!$carExists) {
            return response()->json([
                'message' => 'Car not found in the system',
            ], 404);
        }
        
        // Then check if the car is already checked in
        $car = CheckIn::where('car_id', $validated['plate_number'])
                        ->whereNull('check_out_time')
                        ->get();
        
        if (!$car->isEmpty()) {
            return response()->json([
                'message' => 'Car found',
                'data' => $car
            ]);
        } else {
            return response()->json(['message' => 'Car not found'], 404);
        }
    }
    
    /**
     * Get the active check-in for a specific slot
     * 
     * @param int $slotId
     * @return JsonResponse
     */
    public function getSlotCheckIn($slotId): JsonResponse
    {
        try {
            // Find active check-in record for this slot (not yet checked out)
            $checkIn = CheckIn::where('slot_id', $slotId)
                              ->whereNull('check_out_time')
                              ->orderBy('check_in_time', 'desc')
                              ->first();
            
            if ($checkIn) {
                return response()->json([
                    'message' => 'Check-in found',
                    'check_in' => $checkIn
                ]);
            } else {
                return response()->json(['message' => 'No active check-in found for this slot'], 404);
            }
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Failed to get slot check-in',
                'error' => $e->getMessage(),
            ], 500);
        }
    }
    
    

    /**
     * Generate a detailed report of check-ins by date range
     *
     * @param Request $request
     * @return JsonResponse
     */
    public function reportByDate(Request $request): JsonResponse 
    {
        $request->validate([ 
            'start_date' => 'required|date_format:Y-m-d', 
            'end_date'   => 'required|date_format:Y-m-d|after_or_equal:start_date', 
            'UserEmail'  => 'required|exists:users,email' 
        ]); 
     
        // Get agent information
        $agentEmail = $request->UserEmail; 
        $agent = User::where('email', $agentEmail)->first(); 
     
        if (!$agent) { 
            return response()->json([ 
                'message' => 'Agent not found.', 
                'agent_id' => $agentEmail 
            ], 404); 
        } 
        
        $agentId = $agent->id; 
        $start = Carbon::createFromFormat('Y-m-d', $request->start_date)->startOfDay(); 
        $end   = Carbon::createFromFormat('Y-m-d', $request->end_date)->endOfDay(); 
        
        // Get all parking areas managed by this agent
        $parkingAreas = ParkingSlot::where('agent_id', $agentId)->get(); 
        
        if ($parkingAreas->isEmpty()) { 
            return response()->json([ 
                'message' => 'No parking areas found for this agent.', 
                'agent_id' => $agentEmail, 
                'period' => [ 
                    'start_date' => $start->toDateString(), 
                    'end_date' => $end->toDateString(), 
                ], 
                'overall_stats' => null, 
                'parking_areas' => [],
                'daily_stats' => [] // Added empty daily stats
            ]); 
        } 
        
        // Initialize overall statistics
        $overallStats = [ 
            'total_parking_areas' => $parkingAreas->count(), 
            'total_slots' => 0, 
            'available_slots' => 0, 
            'occupied_slots' => 0, 
            'total_check_ins' => 0, 
            'completed_check_outs' => 0, 
            'currently_parked' => 0, 
            'revenue_potential' => 0,
            'revenue_collected' => 0 // Added revenue collected
        ]; 
        
        // Initialize daily statistics for trend analysis
        $dailyStats = [];
        $currentDate = clone $start;
        
        // Create array of dates between start and end
        while ($currentDate <= $end) {
            $dailyStats[$currentDate->format('Y-m-d')] = [
                'date' => $currentDate->format('Y-m-d'),
                'check_ins' => 0,
                'check_outs' => 0,
                'revenue' => 0
            ];
            $currentDate->addDay();
        }
        
        $parkingAreaDetails = []; 
        $totalRevenue = 0;
        
        foreach ($parkingAreas as $parkingArea) { 
            $slots = Slot::where('parking_slot_id', $parkingArea->id)->get(); 
            
            if ($slots->isEmpty()) { 
                $parkingAreaDetails[] = [ 
                    'id' => $parkingArea->id, 
                    'location_name' => $parkingArea->location_name, 
                    'city' => $parkingArea->city, 
                    'sub_city' => $parkingArea->sub_city, 
                    'woreda' => $parkingArea->woreda, 
                    'stats' => [ 
                        'total_slots' => 0, 
                        'available_slots' => 0, 
                        'occupied_slots' => 0, 
                        'check_ins_during_period' => 0, 
                        'completed_check_outs' => 0, 
                        'currently_parked' => 0,
                        'revenue' => 0 // Added revenue
                    ], 
                    'check_ins' => [],
                    'hourly_distribution' => array_fill(0, 24, 0) // Added hourly distribution
                ]; 
                continue; 
            } 
            
            $slotIds = $slots->pluck('id')->toArray(); 
            
            // Get all check-ins for this parking area during the period
            $checkIns = CheckIn::with(['car', 'slot']) 
                ->whereBetween('check_in_time', [$start, $end]) 
                ->whereIn('slot_id', $slotIds) 
                ->get(); 
                
            $totalSlots = $slots->count(); 
            $availableSlots = $slots->where('status', 'free')->count(); 
            $occupiedSlots = $slots->where('status', 'occupied')->count(); 
            $checkInsCount = $checkIns->count(); 
            $checkOuts = $checkIns->whereNotNull('check_out_time')->count(); 
            $currentlyParked = $checkInsCount - $checkOuts; 
            
            // Calculate revenue for this parking area
            $areaRevenue = 0;
            $hourlyDistribution = array_fill(0, 24, 0); // Initialize hourly distribution
            
            // Update overall stats
            $overallStats['total_slots'] += $totalSlots; 
            $overallStats['available_slots'] += $availableSlots; 
            $overallStats['occupied_slots'] += $occupiedSlots; 
            $overallStats['total_check_ins'] += $checkInsCount; 
            $overallStats['completed_check_outs'] += $checkOuts; 
            $overallStats['currently_parked'] += $currentlyParked; 
            
            $formattedCheckIns = $checkIns->map(function ($checkIn) use (&$areaRevenue, &$dailyStats, &$hourlyDistribution) { 
                $slot = $checkIn->slot; 
                
                // Get check-in hour for hourly distribution
                $checkInHour = $checkIn->check_in_time->hour;
                $hourlyDistribution[$checkInHour]++;
                
                // Update daily stats
                $checkInDate = $checkIn->check_in_time->format('Y-m-d');
                if (isset($dailyStats[$checkInDate])) {
                    $dailyStats[$checkInDate]['check_ins']++;
                }
                
                if ($checkIn->check_out_time) {
                    $checkOutDate = $checkIn->check_out_time->format('Y-m-d');
                    if (isset($dailyStats[$checkOutDate])) {
                        $dailyStats[$checkOutDate]['check_outs']++;
                    }
                    
                    // Calculate fee if available
                    if ($checkIn->fee) {
                        $areaRevenue += $checkIn->fee;
                        if (isset($dailyStats[$checkOutDate])) {
                            $dailyStats[$checkOutDate]['revenue'] += $checkIn->fee;
                        }
                    }
                }
                
                return [ 
                    'id' => $checkIn->id, 
                    'car_plate' => $checkIn->car_id, 
                    'slot_number' => $slot ? $slot->slot_number : 'Unknown', 
                    'check_in_time' => $checkIn->check_in_time->format('Y-m-d H:i:s'), 
                    'check_out_time' => $checkIn->check_out_time ? $checkIn->check_out_time->format('Y-m-d H:i:s') : null, 
                    'duration' => $checkIn->check_out_time ? 
                        $checkIn->check_in_time->diffForHumans($checkIn->check_out_time, true) : 
                        now()->diffForHumans($checkIn->check_in_time, true), 
                    'status' => $checkIn->check_out_time ? 'checked_out' : 'parked',
                    'fee' => $checkIn->fee ?? 0
                ]; 
            }); 
            
            $totalRevenue += $areaRevenue;
            
            $parkingAreaDetails[] = [ 
                'id' => $parkingArea->id, 
                'location_name' => $parkingArea->location_name, 
                'city' => $parkingArea->city, 
                'sub_city' => $parkingArea->sub_city, 
                'woreda' => $parkingArea->woreda, 
                'stats' => [ 
                    'total_slots' => $totalSlots, 
                    'available_slots' => $availableSlots, 
                    'occupied_slots' => $occupiedSlots, 
                    'check_ins_during_period' => $checkInsCount, 
                    'completed_check_outs' => $checkOuts, 
                    'currently_parked' => $currentlyParked,
                    'revenue' => $areaRevenue
                ], 
                'check_ins' => $formattedCheckIns,
                'hourly_distribution' => $hourlyDistribution
            ]; 
        } 
        
        // Update overall revenue
        $overallStats['revenue_collected'] = $totalRevenue;
        
        // Convert daily stats to array format for easier frontend processing
        $dailyStatsArray = array_values($dailyStats);
        
        return response()->json([ 
            'message' => 'Report generated successfully.', 
            'agent_id' => $agentEmail, 
            'period' => [ 
                'start_date' => $start->toDateString(), 
                'end_date' => $end->toDateString(),
            ], 
            'overall_stats' => $overallStats, 
            'parking_areas' => $parkingAreaDetails,
            'daily_stats' => $dailyStatsArray
        ]); 
    }
    


    public function todayCheckIns(Request $request)
    {
        $request->validate([
            'UserEmail' => 'required|exists:users,email'
        ]);
    
        // Find the agent by email
        $agent = User::where('email', $request->UserEmail)->firstOrFail();
    
        /**This line queries the parking_slots table to find all parking slots assigned to a specific agent
         *  (based on their agent_id), and then extracts only their ids using pluck('id'). Then: stores $parkingSlots  = [1, 2];
         * his line queries the slots table to find all individual slots (e.g., A1, A2, A3...) that belong
         *  to the parking slot IDs from the previous step ($parkingSlots), and then extracts only their ids. 
         * $slotIds = [10, 11, 12];
Agent
 └── ParkingSlot (id: 1, 2)
      └── Slot (id: 10, 11, 12)
*/
        $parkingSlots = ParkingSlot::where('agent_id', $agent->id)->pluck('id');
    
        // Get all individual slots from these parking slots
        $slotIds = Slot::whereIn('parking_slot_id', $parkingSlots)->pluck('id');
    
        // Count today’s check-ins for those slots
        $todayCheckIns = CheckIn::whereIn('slot_id', $slotIds)
                                ->where('has_check_in', true)
                                ->whereDate('check_in_time', Carbon::today())
                                ->count();
    
        return response()->json([
            'message' => 'Today check-ins retrieved successfully.',
            'check_ins' => $todayCheckIns,
        ]);
    }
    
//  public function reportByDate(Request $request): JsonResponse
// {
//     // Validate input dates and agent ID
//     $request->validate([
//         'start_date' => 'required|date_format:Y-m-d',
//         'end_date'   => 'required|date_format:Y-m-d|after_or_equal:start_date',
//         'agent_id'   => 'required|exists:users,id'
//     ]);
    
//     $agentId = $request->agent_id;
    
//     // Find the agent's parking slot
//     $parkingSlot = ParkingSlot::where('agent_id', $agentId)->firstOrFail();
//     $parkingSlotId = $parkingSlot->id;
    
//     // Get all slots associated with this parking slot
//     $slots = Slot::where('parking_slot_id', $parkingSlotId)->get();
    
//     if ($slots->isEmpty()) {
//         return response()->json([
//             'message' => 'No slots found for this agent.',
//             'check_ins' => []
//         ]);
//     }
    
//     $slotIds = $slots->pluck('id')->toArray();
    
//     // Convert to Carbon date objects with full day ranges
//     $start = Carbon::createFromFormat('Y-m-d', $request->start_date)->startOfDay();
//     $end   = Carbon::createFromFormat('Y-m-d', $request->end_date)->endOfDay();

//     // Query check-ins within date range for all slots belonging to this agent
//     $checkIns = CheckIn::with(['car', 'slot'])
//         ->whereBetween('check_in_time', [$start, $end])
//         ->whereIn('slot_id', $slotIds)
//         ->get();

//     $totalCheckIns = $checkIns->count();
//     $checkedOut = $checkIns->whereNotNull('check_out_time')->count();
//     $stillParked = $totalCheckIns - $checkedOut;

//     return response()->json([
//         'message' => 'Report generated successfully.',
//         'agent_id' => $agentId,
//         'location' => $parkingSlot->location_name,
//         'city' => $parkingSlot->city,
//         'start_date' => $start->toDateString(),
//         'end_date' => $end->toDateString(),
//         'total_check_ins' => $totalCheckIns,
//         'completed_check_outs' => $checkedOut,
//         'currently_parked' => $stillParked,
//         'details' => $checkIns
//     ]);
// } 

    /**
     * Get car activity records by plate number
     * Returns all check-in records for a specific car
     * 
     * @param Request $request
     * @return JsonResponse
     */
    public function getCarActivity(Request $request): JsonResponse
    {
        try {
            $plate_number = $request->input('plate_number');
            
            if (!$plate_number) {
                return response()->json([
                    'error' => 'Plate number is required'
                ], 400);
            }

            // Get all check-ins for this plate number
            $checkIns = CheckIn::where('car_id', $plate_number)
                ->with('car') // Eager load car details
                ->get();

            if ($checkIns->isEmpty()) {
                return response()->json([
                    'error' => 'No activity records found for this plate number'
                ], 404);
            }

            // Format the response data
            $car = $checkIns->first()->car;
            $formattedCheckIns = $checkIns->map(function ($checkIn) {
                return [
                    'id' => $checkIn->id,
                    'car_id' => $checkIn->car_id,
                    'slot_id' => $checkIn->slot_id,
                    'check_in_time' => $checkIn->check_in_time->toDateTimeString(),
                    'check_out_time' => $checkIn->check_out_time ? $checkIn->check_out_time->toDateTimeString() : null,
                    'status' => $checkIn->status,
                    'has_check_in' => $checkIn->has_check_in
                ];
            });

            return response()->json([
                'car' => [
                    'plate_number' => $car->plate_number,
                    'make' => $car->make,
                    'model' => $car->model,
                    'color' => $car->color
                ],
                'check_ins' => $formattedCheckIns
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'error' => 'Failed to fetch car activity: ' . $e->getMessage()
            ], 500);
        }
    }
}
