<?php

namespace App\Http\Controllers;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Carbon\Carbon;
use App\Models\Reservation;
use App\Models\Car;
use App\Models\Slot;
use App\Models\CheckIn;
use App\Models\ParkingSlot;
use App\Models\User;


class ReservationController extends Controller
{
    public function makeReservation(Request $request)
{
    try {
        $validated = $request->validate([
            'plate_number' => 'required|string',
            'slot_id' => 'required|exists:slots,id',
        ]);
    } catch (\Illuminate\Validation\ValidationException $e) {
        return response()->json([
            'errors' => $e->errors(),
            'message' => 'Validation failed'
        ], 422);
    }

    $plateNumber = strtoupper(trim($validated['plate_number']));
    $slotId = $validated['slot_id'];

    // Check if the car is registered in the database
    $carExists = Car::where('plate_number', $plateNumber)->exists();
    if (!$carExists) {
        return response()->json(['message' => 'Car not registered in the database.'], 400);
    }

    // Check if the car is already checked in (no check out yet)
    $isCheckedIn = CheckIn::where('car_id', $plateNumber)
        ->whereNull('check_out_time')
        ->exists();

    if ($isCheckedIn) {
        return response()->json(['message' => 'Car is already checked in. Please check out before making a new reservation.'], 400);
    }

    // Check for existing active reservation
    $hasReservation = Reservation::where('plate_number', $plateNumber)
        ->where('status', 'active')
        ->exists();

    if ($hasReservation) {
        return response()->json(['message' => 'An active reservation already exists for this car.'], 400);
    }

    // Load slot and verify it's free
    $slot = Slot::find($slotId);
    if (!$slot || $slot->status !== 'free') {
        return response()->json(['message' => 'Selected slot is not available.'], 400);
    }

    // Check if the parking area (parent) is available
    $parkingSlot = ParkingSlot::find($slot->parking_slot_id);
    if (!$parkingSlot || $parkingSlot->status !== 'available') {
        return response()->json(['message' => 'The parking area is currently unavailable.'], 400);
    }

    // Reserve the slot
    $reservation = Reservation::create([
        'plate_number' => $plateNumber,
        'slot_id' => $slotId,
        'status' => 'active',
        'reserved_at' => now(),
        'expires_at' => now()->addMinutes(1),
    ]);

    // Update slot status to reserved
    $slot->status = 'reserved';
    $slot->save();

    return response()->json([
        'message' => 'Reservation created successfully.',
        'reservation' => $reservation,
        'slot_number'=>$slot->slot_number,
        'slot' => $slot,
    ], 201);
}

     
    //manual cancile reservation via plate number 
    public function cancelReservationByPlateNumber(Request $request)
    {
        $request->validate([
            'plate_number' => 'required|string',
            'unique_number' => 'required|string|max:6',
        ]);

        $plateNumber = $request->input('plate_number');
        $uniqueNumber = $request->input('unique_number');

        // Verify car exists with both plate number and unique number
        $car = Car::where('plate_number', $plateNumber)
            ->where('unique_number', $uniqueNumber)
            ->first();

        if (!$car) {
            return response()->json([
                'message' => 'Invalid combination of plate number and unique number'
            ], 404);
        }

        // Find active reservation
        $reservation = Reservation::where('plate_number', $plateNumber)
            ->where('status', 'active')
            ->first();

        if (!$reservation) {
            return response()->json([
                'message' => 'No active reservation found for this car'
            ], 404);
        }

        // Use the existing cancelReservation method
        $result = $this->cancelReservation($reservation->id);

        return $result;
    }

    /**
     * Cancel a reservation by plate number and unique number
     */
    public function cancelReservation(Request $request)
    {
        $request->validate([
            'plate_number' => 'required|string',
            'unique_number' => 'required|string|max:6',
        ]);

        $plateNumber = $request->input('plate_number');
        $uniqueNumber = $request->input('unique_number');

        // Verify car exists with both plate number and unique number
        $car = Car::where('plate_number', $plateNumber)
            ->where('unique_number', $uniqueNumber)
            ->first();

        if (!$car) {
            return response()->json([
                'message' => 'Invalid combination of plate number and unique number'
            ], 404);
        }

        // Find active reservation
        $reservation = Reservation::where('plate_number', $plateNumber)
            ->where('status', 'active')
            ->first();

        if (!$reservation) {
            return response()->json([
                'message' => 'No active reservation found for this car'
            ], 404);
        }

        // Cancel the reservation
        $reservation->status = 'cancelled';
        $reservation->save();

        // Release the slot
        $slot = $reservation->slot;
        if ($slot) {
            $slot->status = 'free';
            $slot->save();
        }

        return response()->json([
            'message' => 'Reservation cancelled successfully',
            'reservation' => $reservation,
            'slot' => $slot
        ]);
    }

    public function getActiveReservationsByAgent(Request $request)
{
    $request->validate([
        'email' => 'required|email|exists:users,email',
    ]);

    $email = $request->email;

    // Get agent
    $agent = DB::table('users')->where('email', $email)->where('role', 'agent')->first();
    if (!$agent) {
        return response()->json(['message' => 'Agent not found or invalid role'], 404);
    }

    // Get all parking slot IDs for the agent
    $parkingSlotIds = DB::table('parking_slots')
        ->where('agent_id', $agent->id)
        ->pluck('id');

    // Get all slot IDs under those parking slots
    $slotIds = DB::table('slots')
        ->whereIn('parking_slot_id', $parkingSlotIds)
        ->pluck('id');

    // Get all active reservations for those slots
    $reservations = DB::table('reservations')
        ->join('slots', 'reservations.slot_id', '=', 'slots.id')
        ->join('parking_slots', 'slots.parking_slot_id', '=', 'parking_slots.id')
        ->where('reservations.status', 'active')
        ->whereIn('reservations.slot_id', $slotIds)
        ->select(
            'reservations.*',
            'slots.slot_number',
            'slots.status as slot_status',
            'parking_slots.city',
            'parking_slots.sub_city',
            'parking_slots.woreda',
            'parking_slots.location_name'
        )
        ->get();

    return response()->json([
        'agent' => [
            'name' => $agent->name,
            'email' => $agent->email,
        ],
        'reservations' => $reservations,
        'parkingSlotIds'=>$parkingSlotIds,
        'slotIds'=>$slotIds
    ]);
}



public function checkInByReservation(Request $request)
{
    $request->validate([
        'plate_number' => 'required|string',
        'email' => 'required|email|exists:users,email'
    ]);

    // 1. Check if user is a valid agent
    $user = DB::table('users')
        ->where('email', $request->email)
        ->where('role', 'agent')
        ->where('status', 'active')
        ->first();

    if (!$user) {
        return response()->json(['message' => 'Unauthorized or inactive agent'], 403);
    }

    // 2. Get valid reservation for this car
    $reservation = DB::table('reservations')
        ->where('plate_number', $request->plate_number)
        ->where('status', 'active')
        ->where('expires_at', '>',now())
        ->first();

    if (!$reservation) {
        return response()->json(['message' => 'No valid active reservation found.'], 404);
    }

    // 3. Get the slot for the reservation
    $slot = DB::table('slots')->where('id', $reservation->slot_id)->first();

    if (!$slot || $slot->status !== 'reserved') {
        return response()->json(['message' => 'Slot is not reserved or doesn’t exist.'], 400);
    }

    // 4. Check if car is already checked in
    $alreadyCheckedIn = DB::table('check_ins')
        ->where('car_id', $request->plate_number)
        ->whereNull('check_out_time')
        ->exists();

    if ($alreadyCheckedIn) {
        return response()->json(['message' => 'This car is already checked in.'], 400);
    }

    // 5. Insert new check-in
    $checkInId = DB::table('check_ins')->insertGetId([
        'car_id' => $request->plate_number,
        'slot_id' => $reservation->slot_id,
        'check_in_time' => Carbon::now(),
        'has_check_in' => true,
        'created_at' => Carbon::now(),
        'updated_at' => Carbon::now(),
    ]);

    // 6. Update reservation status to checked_in
    DB::table('reservations')
        ->where('id', $reservation->id)
        ->update(['status' => 'checked_in']);

    // 7. Update slot status to occupied
    DB::table('slots')
        ->where('id', $slot->id)
        ->update(['status' => 'occupied']);

    // 8. Return response
    return response()->json([
        'message' => 'Car checked in successfully.',
        'check_in_id' => $checkInId,
        'slot_id' => $slot->id,
        'reservation_id' => $reservation->id
    ], 201);
}
public function cancelReservationByAgent(Request $request)
{
    $request->validate([
        'plate_number' => 'required|string',
        'agent_email' => 'required|email|exists:users,email'
    ]);

    $plateNumber = $request->input('plate_number');
    $agentEmail = $request->input('agent_email');

    // Verify agent
    $agent = User::where('email', $agentEmail)->where('role', 'agent')->first();
    if (!$agent) {
        return response()->json([
            'message' => 'Invalid agent credentials'
        ], 403);
    }

    // Find active reservation
    $reservation = Reservation::where('plate_number', $plateNumber)
        ->where('status', 'active')
        ->first();

    if (!$reservation) {
        return response()->json([
            'message' => 'No active reservation found for this car'
        ], 404);
    }

    // Cancel the reservation
    $reservation->status = 'cancelled';
    $reservation->save();

    // Release the slot
    $slot = Slot::find($reservation->slot_id);
    if ($slot) {
        $slot->status = 'free';
        $slot->save();
    }

    return response()->json([
        'message' => 'Reservation cancelled successfully',
        'reservation' => $reservation,
        'slot' => $slot
    ]);
}

public function reservationReport(Request $request)
{
    $request->validate([
        'email' => 'required|email|exists:users,email',
        'start_date' => 'required|date',
        'end_date' => 'required|date|after_or_equal:start_date',
    ]);

    // 1. Verify agent
    $user = User::where('email', $request->email)
                ->where('role', 'agent')
                ->where('status', 'active')
                ->first();

    if (!$user) {
        return response()->json(['message' => 'Unauthorized or inactive agent'], 403);
    }

    // 2. Get agent's parking slots
    $parkingSlots = ParkingSlot::where('agent_id', $user->id)->get();

    if ($parkingSlots->isEmpty()) {
        return response()->json(['message' => 'No parking slots found for this agent.'], 404);
    }

    // 3. Prepare report data
    $report = [];

    foreach ($parkingSlots as $parkingSlot) {
        // Get all slot IDs under this parking slot
        $slotIds = Slot::where('parking_slot_id', $parkingSlot->id)->pluck('id');

        // Filter reservations in date range
        $reservations = Reservation::whereIn('slot_id', $slotIds)
            ->whereBetween('reserved_at', [$request->start_date, $request->end_date])
            ->get();

        // Count by status
        $counts = [
            'total' => $reservations->count(),
            'active' => $reservations->where('status', 'active')->count(),
            'cancelled' => $reservations->where('status', 'cancelled')->count(),
            'expired' => $reservations->where('status', 'expired')->count(),
            'checked_in' => $reservations->where('status', 'checked_in')->count(),
        ];

        // Push to report
        $report[] = [
            'agent_name' => $user->name,
            'agent_email' => $user->email,
            'parking_area' => [
                'location_name' => $parkingSlot->location_name,
                'city' => $parkingSlot->city,
                'sub_city' => $parkingSlot->sub_city,
                'woreda' => $parkingSlot->woreda,
            ],
            'reservation_summary' => $counts
        ];
    }

    return response()->json(['report' => $report]);
}


    /**
     * Get all reservations for an agent with customer information, filtering, pagination, and search
     */
    public function getAllReservationsByAgent(Request $request)
    {
        $request->validate([
            'email' => 'required|email|exists:users,email',
            'status' => 'nullable|in:active,cancelled,expired,checked_in',
            'search' => 'nullable|string|max:255',
            'page' => 'nullable|integer|min:1',
            'per_page' => 'nullable|integer|min:1|max:100'
        ]);

        $email = $request->email;
        $statusFilter = $request->status;
        $searchTerm = $request->search;
        $page = $request->get('page', 1);
        $perPage = $request->get('per_page', 10);

        // Get agent
        $agent = DB::table('users')->where('email', $email)->where('role', 'agent')->first();
        if (!$agent) {
            return response()->json(['message' => 'Agent not found or invalid role'], 404);
        }

        // Get all parking slot IDs for the agent
        $parkingSlotIds = DB::table('parking_slots')
            ->where('agent_id', $agent->id)
            ->pluck('id');

        // Get all slot IDs under those parking slots
        $slotIds = DB::table('slots')
            ->whereIn('parking_slot_id', $parkingSlotIds)
            ->pluck('id');

        // Build the query for reservations with customer info
        $query = DB::table('reservations')
            ->join('slots', 'reservations.slot_id', '=', 'slots.id')
            ->join('parking_slots', 'slots.parking_slot_id', '=', 'parking_slots.id')
            ->join('cars', 'reservations.plate_number', '=', 'cars.plate_number')
            ->leftJoin('customers', 'cars.plate_number', '=', 'customers.plate_number')
            ->whereIn('reservations.slot_id', $slotIds)
            ->select(
                'reservations.*',
                'slots.slot_number',
                'slots.status as slot_status',
                'parking_slots.city',
                'parking_slots.sub_city',
                'parking_slots.woreda',
                'parking_slots.location_name',
                'cars.make as car_make',
                'cars.model as car_model',
                'cars.color as car_color',
                'customers.full_name as customer_name',
                'customers.phone as customer_phone'
            );

        // Apply status filter if provided
        if ($statusFilter) {
            $query->where('reservations.status', $statusFilter);
        }

        // Apply search filter if provided
        if ($searchTerm) {
            $originalSearchTerm = trim($searchTerm);
            $partialSearchTerm = '%' . strtolower($originalSearchTerm) . '%';
            $exactSearchTerm = strtolower($originalSearchTerm);
            
            $query->where(function($q) use ($partialSearchTerm, $exactSearchTerm) {
                // Exact match for plate number (strict search)
                $q->whereRaw('LOWER(reservations.plate_number) = ?', [$exactSearchTerm])
                  // Partial match for other fields
                  ->orWhereRaw('LOWER(COALESCE(customers.full_name, "")) LIKE ?', [$partialSearchTerm])
                  ->orWhereRaw('LOWER(COALESCE(customers.phone, "")) LIKE ?', [$partialSearchTerm])
                  ->orWhereRaw('LOWER(slots.slot_number) LIKE ?', [$partialSearchTerm])
                  ->orWhereRaw('LOWER(CONCAT(parking_slots.city, " ", parking_slots.sub_city, " ", parking_slots.woreda, " ", parking_slots.location_name)) LIKE ?', [$partialSearchTerm])
                  ->orWhereRaw('LOWER(reservations.status) LIKE ?', [$partialSearchTerm])
                  ->orWhereRaw('LOWER(cars.make) LIKE ?', [$partialSearchTerm])
                  ->orWhereRaw('LOWER(cars.model) LIKE ?', [$partialSearchTerm])
                  ->orWhereRaw('LOWER(cars.color) LIKE ?', [$partialSearchTerm]);
            });
        }

        // Get total count before pagination for metadata
        $totalCount = $query->count();

        // Apply pagination and ordering
        $reservations = $query->orderBy('reservations.reserved_at', 'desc')
                             ->offset(($page - 1) * $perPage)
                             ->limit($perPage)
                             ->get();

        // Calculate pagination metadata
        $lastPage = ceil($totalCount / $perPage);
        $hasNextPage = $page < $lastPage;
        $hasPrevPage = $page > 1;

        // Get status counts (without pagination for accurate totals)
        $statusQuery = DB::table('reservations')
            ->join('slots', 'reservations.slot_id', '=', 'slots.id')
            ->join('parking_slots', 'slots.parking_slot_id', '=', 'parking_slots.id')
            ->join('cars', 'reservations.plate_number', '=', 'cars.plate_number')
            ->leftJoin('customers', 'cars.plate_number', '=', 'customers.plate_number')
            ->whereIn('reservations.slot_id', $slotIds);

        // Apply search filter to status counts as well
        if ($searchTerm) {
            $originalSearchTerm = trim($searchTerm);
            $partialSearchTerm = '%' . strtolower($originalSearchTerm) . '%';
            $exactSearchTerm = strtolower($originalSearchTerm);
            
            $statusQuery->where(function($q) use ($partialSearchTerm, $exactSearchTerm) {
                // Exact match for plate number (strict search)
                $q->whereRaw('LOWER(reservations.plate_number) = ?', [$exactSearchTerm])
                  // Partial match for other fields
                  ->orWhereRaw('LOWER(COALESCE(customers.full_name, "")) LIKE ?', [$partialSearchTerm])
                  ->orWhereRaw('LOWER(COALESCE(customers.phone, "")) LIKE ?', [$partialSearchTerm])
                  ->orWhereRaw('LOWER(slots.slot_number) LIKE ?', [$partialSearchTerm])
                  ->orWhereRaw('LOWER(CONCAT(parking_slots.city, " ", parking_slots.sub_city, " ", parking_slots.woreda, " ", parking_slots.location_name)) LIKE ?', [$partialSearchTerm])
                  ->orWhereRaw('LOWER(reservations.status) LIKE ?', [$partialSearchTerm])
                  ->orWhereRaw('LOWER(cars.make) LIKE ?', [$partialSearchTerm])
                  ->orWhereRaw('LOWER(cars.model) LIKE ?', [$partialSearchTerm])
                  ->orWhereRaw('LOWER(cars.color) LIKE ?', [$partialSearchTerm]);
            });
        }

        $allFilteredReservations = $statusQuery->select('reservations.status')->get();

        return response()->json([
            'agent' => [
                'name' => $agent->name,
                'email' => $agent->email,
            ],
            'reservations' => $reservations,
            'pagination' => [
                'current_page' => (int) $page,
                'per_page' => (int) $perPage,
                'total' => (int) $totalCount,
                'last_page' => (int) $lastPage,
                'has_next_page' => $hasNextPage,
                'has_prev_page' => $hasPrevPage,
                'from' => ($page - 1) * $perPage + 1,
                'to' => min($page * $perPage, $totalCount)
            ],
            'status_counts' => [
                'active' => $allFilteredReservations->where('status', 'active')->count(),
                'cancelled' => $allFilteredReservations->where('status', 'cancelled')->count(),
                'expired' => $allFilteredReservations->where('status', 'expired')->count(),
                'checked_in' => $allFilteredReservations->where('status', 'checked_in')->count(),
            ],
            'search' => [
                'term' => $request->search,
                'total_filtered' => (int) $totalCount
            ]
        ]);
    }

    /**
     * Get customer reservation activity count for an agent
     */
    public function getCustomerReservationActivity(Request $request)
    {
        $request->validate([
            'email' => 'required|email|exists:users,email',
            'start_date' => 'required|date',
            'end_date' => 'required|date|after_or_equal:start_date',
            'status' => 'required|in:active,cancelled,expired,checked_in',
            'min_count' => 'required|integer|min:1'
        ]);

        $email = $request->email;
        $startDate = $request->start_date;
        $endDate = $request->end_date;
        $status = $request->status;
        $minCount = $request->min_count;

        // Get agent
        $agent = DB::table('users')->where('email', $email)->where('role', 'agent')->first();
        if (!$agent) {
            return response()->json(['message' => 'Agent not found or invalid role'], 404);
        }

        // Get all parking slot IDs for the agent
        $parkingSlotIds = DB::table('parking_slots')
            ->where('agent_id', $agent->id)
            ->pluck('id');

        // Get all slot IDs under those parking slots
        $slotIds = DB::table('slots')
            ->whereIn('parking_slot_id', $parkingSlotIds)
            ->pluck('id');

        // Get customer reservation activity with the specified criteria
        $customerActivity = DB::table('reservations')
            ->join('slots', 'reservations.slot_id', '=', 'slots.id')
            ->join('parking_slots', 'slots.parking_slot_id', '=', 'parking_slots.id')
            ->join('cars', 'reservations.plate_number', '=', 'cars.plate_number')
            ->leftJoin('customers', 'cars.plate_number', '=', 'customers.plate_number')
            ->whereIn('reservations.slot_id', $slotIds)
            ->where('reservations.status', $status)
            ->whereBetween('reservations.reserved_at', [$startDate, $endDate])
            ->select(
                'customers.full_name as customer_name',
                'customers.phone as customer_phone',
                'reservations.plate_number',
                DB::raw('COUNT(*) as reservation_count'),
                DB::raw('COUNT(DISTINCT reservations.plate_number) as car_count')
            )
            ->groupBy('customers.full_name', 'customers.phone', 'reservations.plate_number')
            ->having('reservation_count', '>=', $minCount)
            ->orderBy('reservation_count', 'desc')
            ->get();

        // Group by customer to get total counts per customer
        $customerSummary = [];
        foreach ($customerActivity as $activity) {
            $customerKey = $activity->customer_name ?: 'Unknown Customer';
            
            if (!isset($customerSummary[$customerKey])) {
                $customerSummary[$customerKey] = [
                    'customer_name' => $activity->customer_name ?: 'N/A',
                    'customer_phone' => $activity->customer_phone ?: 'N/A',
                    'total_reservations' => 0,
                    'car_count' => 0,
                    'cars' => []
                ];
            }
            
            $customerSummary[$customerKey]['total_reservations'] += $activity->reservation_count;
            $customerSummary[$customerKey]['car_count']++;
            $customerSummary[$customerKey]['cars'][] = [
                'plate_number' => $activity->plate_number,
                'reservation_count' => $activity->reservation_count
            ];
        }

        // Filter customers who meet the minimum count criteria
        $filteredCustomers = array_filter($customerSummary, function($customer) use ($minCount) {
            return $customer['total_reservations'] >= $minCount;
        });

        // Convert to indexed array and sort by total reservations
        $result = array_values($filteredCustomers);
        usort($result, function($a, $b) {
            return $b['total_reservations'] - $a['total_reservations'];
        });

        return response()->json([
            'agent' => [
                'name' => $agent->name,
                'email' => $agent->email,
            ],
            'criteria' => [
                'start_date' => $startDate,
                'end_date' => $endDate,
                'status' => $status,
                'min_count' => $minCount
            ],
            'customers' => $result,
            'total_customers_found' => count($result)
        ]);
    }
}
