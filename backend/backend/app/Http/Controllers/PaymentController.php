<?php
namespace App\Http\Controllers;

use Illuminate\Http\Request;
use App\Models\Slot;
use App\Models\ParkingSlot;
use App\Models\ParkingPrice;
use App\Models\Payment;
use App\Models\User;
use Carbon\Carbon;


class PaymentController extends Controller
{ public function todayPaymentReport(Request $request){
    // Validate that email is provided
$request->validate([
    'email' => 'required|email|exists:users,email'
]);

// Find the user by email
$user = User::where('email', $request->email)->first();

// Check if the user is an active admin
if (!$user || $user->role !== 'admin' || $user->status !== 'active') {
    return response()->json([
        'message' => 'Unauthorized: only active admins can access this data.'
    ], 403);
}

// Get today's date
$today = Carbon::today();

// Calculate today's totals
$totalCheckIn = Payment::whereDate('paid_at', $today)
    ->where('payment_reason', 'check_in')
    ->sum('amount');

$totalReservation = Payment::whereDate('paid_at', $today)
    ->where('payment_reason', 'reservation')
    ->sum('amount');

$grandTotal = $totalCheckIn + $totalReservation;

// Calculate last 7 days totals (including today)
$weekStart = Carbon::today()->subDays(6); // 6 days before today + today = 7 days
$weekEnd = Carbon::today();

$weekCheckIn = Payment::whereBetween('paid_at', [$weekStart, $weekEnd])
    ->where('payment_reason', 'check_in')
    ->sum('amount');

$weekReservation = Payment::whereBetween('paid_at', [$weekStart, $weekEnd])
    ->where('payment_reason', 'reservation')
    ->sum('amount');

$weekGrandTotal = $weekCheckIn + $weekReservation;

// Function to calculate trend in percentage
$calculateTrend = function($todayAmount, $weekAmount) {
    if ($weekAmount == 0) return '0%'; // avoid division by zero
    return round((($todayAmount - ($weekAmount - $todayAmount)) / ($weekAmount - $todayAmount)) * 100, 2);
};

// Build final results with clear trend labels
$result = [
    'date' => $today->toDateString(),
    'grand_total' => $grandTotal,
    'total_check_in' => $totalCheckIn,
    'total_reservation' => $totalReservation,
    'total_trend' => $calculateTrend($grandTotal, $weekGrandTotal),
    'checkin_trend' => $calculateTrend($totalCheckIn, $weekCheckIn),
    'reservation_trend' => $calculateTrend($totalReservation, $weekReservation),
    'week_start' => $weekStart->toDateString(),
    'week_end' => $weekEnd->toDateString()
];

return response()->json($result);
}




    // 💳 Pay for Reservation
    public function payForReservation(Request $request)
    {
        $validated = $request->validate([
            'slot_id' => 'required|exists:slots,id',
            'plate_number' => 'required|exists:cars,plate_number',
        ]);

        // Resolve slot and parking area
        $slot = Slot::find($validated['slot_id']);
        if (!$slot) {
            return response()->json(['message' => 'Slot not found.'], 404);
        }
        $parkingSlotId = $slot->parking_slot_id;

        // Get price
        $price = ParkingPrice::where('parking_slot_id', $parkingSlotId)->value('reservation_price');
        if ($price === null) {
            return response()->json(['message' => 'Price not set for this parking area.'], 404);
        }

        // Create payment
        $payment = Payment::create([
            'plate_number' => $validated['plate_number'],
            'parking_slot_id' => $parkingSlotId,
            'amount' => $price,
            'payment_reason' => 'reservation',
            'paid_at' => Carbon::now(),
        ]);

        return response()->json([
            'message' => 'Payment for reservation successful.',
            'payment' => $payment
        ], 201);
    }

    // 💳 Pay for Check-In
    public function payForCheckIn(Request $request)
    {
        $validated = $request->validate([
            'slot_id' => 'required|exists:slots,id',
            'plate_number' => 'required|exists:cars,plate_number',
            'amount' => 'required|numeric|min:0',
        ]);

        // Resolve slot and parking area
        $slot = Slot::find($validated['slot_id']);
        if (!$slot) {
            return response()->json(['message' => 'Slot not found.'], 404);
        }
        $parkingSlotId = $slot->parking_slot_id;

        // Get price
        $price = ParkingPrice::where('parking_slot_id', $parkingSlotId)->value('price_per_hour');
        if ($price === null) {
            return response()->json(['message' => 'Price not set for this parking area.'], 404);
        }

        // Create payment
        $payment = Payment::create([
            'plate_number' => $validated['plate_number'],
            'parking_slot_id' => $parkingSlotId,
            'amount' => $validated['amount'],
            'payment_reason' => 'check_in',
            'paid_at' => Carbon::now(),
        ]);

        return response()->json([
            'message' => 'Payment for check-in successful.',
            'payment' => $payment
        ], 201);
    }
    public function paymentReport(Request $request)
{
    $request->validate([
        'email' => 'required|email|exists:users,email',
        'start_date' => 'required|date',
        'end_date' => 'required|date|after_or_equal:start_date',
    ]);

    // 1. Find the active agent
    $user = User::where('email', $request->email)
                ->where('role', 'agent')
                ->where('status', 'active')
                ->first();

    if (!$user) {
        return response()->json(['message' => 'Unauthorized or inactive agent'], 403);
    }

    // 2. Get parking slots managed by the agent
    $parkingSlotIds = ParkingSlot::where('agent_id', $user->id)->pluck('id');

    if ($parkingSlotIds->isEmpty()) {
        return response()->json(['message' => 'No parking slots found for this agent'], 404);
    }

    // 3. Get all payments for those slots within date range
    $payments = Payment::whereIn('parking_slot_id', $parkingSlotIds)
        ->whereBetween('paid_at', [$request->start_date, $request->end_date])
        ->get();

    // 4. Split by payment reason
    $reservationPayments = $payments->where('payment_reason', 'reservation');
    $checkInPayments = $payments->where('payment_reason', 'check_in');

    // 5. Final report
    $report = [
        'agent_name' => $user->name,
        'agent_email' => $user->email,
        'date_range' => [
            'from' => $request->start_date,
            'to' => $request->end_date,
        ],
        'summary' => [
            'total_payments' => $payments->count(),
            'total_amount' => $payments->sum('amount'),

            'by_reason' => [
                'reservation' => [
                    'count' => $reservationPayments->count(),
                    'total' => $reservationPayments->sum('amount'),
                ],
                'check_in' => [
                    'count' => $checkInPayments->count(),
                    'total' => $checkInPayments->sum('amount'),
                ],
            ],
        ],
    ];

    return response()->json($report);
}

    /**
     * Get agent revenue analytics for today with 7-day trend analysis
     * Shows today's grand total, today's check-in revenue, today's reservation revenue
     */
    public function getAgentRevenueAnalytics(Request $request)
    {
        $request->validate([
            'email' => 'required|email|exists:users,email'
        ]);

        // Find the agent
        $agent = User::where('email', $request->email)
                    ->where('role', 'agent')
                    ->where('status', 'active')
                    ->first();

        if (!$agent) {
            return response()->json(['message' => 'Unauthorized or inactive agent'], 403);
        }

        // Get parking slots managed by the agent
        $parkingSlotIds = ParkingSlot::where('agent_id', $agent->id)->pluck('id');

        if ($parkingSlotIds->isEmpty()) {
            return response()->json([
                'today_grand_total' => 0,
                'today_checkin_revenue' => 0,
                'today_reservation_revenue' => 0,
                'trend_analysis' => [
                    'daily_data' => [],
                    'total_trend' => '0%',
                    'checkin_trend' => '0%',
                    'reservation_trend' => '0%'
                ]
            ]);
        }

        // Get today's date
        $today = Carbon::today();

        // 1. Today's Grand Total (all payments today)
        $todayGrandTotal = Payment::whereIn('parking_slot_id', $parkingSlotIds)
            ->whereDate('paid_at', $today)
            ->sum('amount');

        // 2. Today's Check-in Revenue
        $todayCheckinRevenue = Payment::whereIn('parking_slot_id', $parkingSlotIds)
            ->whereDate('paid_at', $today)
            ->where('payment_reason', 'check_in')
            ->sum('amount');

        // 3. Today's Reservation Revenue
        $todayReservationRevenue = Payment::whereIn('parking_slot_id', $parkingSlotIds)
            ->whereDate('paid_at', $today)
            ->where('payment_reason', 'reservation')
            ->sum('amount');

        // 4. 7-Day Trend Analysis - Last 7 days daily data
        $dailyData = [];
        for ($i = 6; $i >= 0; $i--) {
            $date = Carbon::today()->subDays($i);
            
            $dayTotal = Payment::whereIn('parking_slot_id', $parkingSlotIds)
                ->whereDate('paid_at', $date)
                ->sum('amount');
                
            $dayCheckin = Payment::whereIn('parking_slot_id', $parkingSlotIds)
                ->whereDate('paid_at', $date)
                ->where('payment_reason', 'check_in')
                ->sum('amount');
                
            $dayReservation = Payment::whereIn('parking_slot_id', $parkingSlotIds)
                ->whereDate('paid_at', $date)
                ->where('payment_reason', 'reservation')
                ->sum('amount');

            $dailyData[] = [
                'date' => $date->format('Y-m-d'),
                'day_name' => $date->format('D'),
                'total' => (float) $dayTotal,
                'checkin' => (float) $dayCheckin,
                'reservation' => (float) $dayReservation
            ];
        }

        // Calculate trends (compare today vs average of previous 6 days)
        $previousDaysData = array_slice($dailyData, 0, 6); // First 6 days (excluding today)
        $todayData = end($dailyData); // Last element (today)

        $avgPreviousTotal = count($previousDaysData) > 0 ?
            array_sum(array_column($previousDaysData, 'total')) / count($previousDaysData) : 0;
        $avgPreviousCheckin = count($previousDaysData) > 0 ?
            array_sum(array_column($previousDaysData, 'checkin')) / count($previousDaysData) : 0;
        $avgPreviousReservation = count($previousDaysData) > 0 ?
            array_sum(array_column($previousDaysData, 'reservation')) / count($previousDaysData) : 0;

        // Calculate percentage change
        $calculateTrend = function($today, $avgPrevious) {
            if ($avgPrevious == 0) {
                return $today > 0 ? '+100%' : '0%';
            }
            $change = (($today - $avgPrevious) / $avgPrevious) * 100;
            return ($change >= 0 ? '+' : '') . number_format($change, 1) . '%';
        };

        $totalTrend = $calculateTrend($todayData['total'], $avgPreviousTotal);
        $checkinTrend = $calculateTrend($todayData['checkin'], $avgPreviousCheckin);
        $reservationTrend = $calculateTrend($todayData['reservation'], $avgPreviousReservation);

        return response()->json([
            'today_grand_total' => (float) $todayGrandTotal,
            'today_checkin_revenue' => (float) $todayCheckinRevenue,
            'today_reservation_revenue' => (float) $todayReservationRevenue,
            'trend_analysis' => [
                'daily_data' => $dailyData,
                'total_trend' => $totalTrend,
                'checkin_trend' => $checkinTrend,
                'reservation_trend' => $reservationTrend
            ]
        ]);
    }
}
