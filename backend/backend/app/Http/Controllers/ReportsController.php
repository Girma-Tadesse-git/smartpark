<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use App\Models\User;
use App\Models\ParkingSlot;
use App\Models\Slot;
use App\Models\CheckIn;
use App\Models\Payment;
use App\Models\Reservation;
use Carbon\Carbon;

class ReportsController extends Controller
{
    /**
     * Get reservations for an agent
     */
    public function getActiveReservationsByAgent(Request $request)
    {
        try {
            $email = $request->input('email');
            $startDate = $request->input('start_date');
            $endDate = $request->input('end_date');
            
            if (!$email) {
                return response()->json([
                    'message' => 'Email is required',
                    'error' => 'MISSING_EMAIL'
                ], 400);
            }

            // Find the agent
            $agent = User::where('email', $email)->first();
            
            if (!$agent) {
                return response()->json([
                    'message' => 'Agent not found',
                    'error' => 'AGENT_NOT_FOUND'
                ], 404);
            }

            // Get agent's parking slots
            $parkingSlots = ParkingSlot::where('agent_id', $agent->id)->get();
            
            if ($parkingSlots->isEmpty()) {
                return response()->json([
                    'success' => true,
                    'message' => 'No parking slots found for this agent',
                    'data' => [
                        'reservations' => [],
                        'total_count' => 0
                    ]
                ], 200);
            }

            $parkingSlotIds = $parkingSlots->pluck('id');

            // Get slots for these parking slots
            $slots = Slot::whereIn('parking_slot_id', $parkingSlotIds)->get();
            $slotIds = $slots->pluck('id');

            // Build reservations query with joins to get location info
            $reservationsQuery = DB::table('reservations')
                ->join('slots', 'reservations.slot_id', '=', 'slots.id')
                ->join('parking_slots', 'slots.parking_slot_id', '=', 'parking_slots.id')
                ->whereIn('reservations.slot_id', $slotIds)
                ->select(
                    'reservations.*',
                    'slots.slot_number',
                    'parking_slots.location_name',
                    'parking_slots.city',
                    'parking_slots.sub_city',
                    'parking_slots.woreda'
                );

            // Apply date filters if provided
            if ($startDate) {
                $reservationsQuery->whereDate('reservations.reserved_at', '>=', $startDate);
            }
            if ($endDate) {
                $reservationsQuery->whereDate('reservations.reserved_at', '<=', $endDate);
            }

            $reservations = $reservationsQuery->orderBy('reservations.reserved_at', 'desc')->get();

            return response()->json([
                'success' => true,
                'message' => 'Reservations retrieved successfully',
                'data' => [
                    'reservations' => $reservations,
                    'total_count' => $reservations->count()
                ]
            ], 200);

        } catch (\Exception $e) {
            \Log::error('Error in getActiveReservationsByAgent: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to retrieve reservations',
                'error' => 'SERVER_ERROR'
            ], 500);
        }
    }

    /**
     * Get check-in report for an agent by date range
     */
    public function getCheckInReport(Request $request)
    {
        try {
            $startDate = $request->input('start_date');
            $endDate = $request->input('end_date');
            $userEmail = $request->input('UserEmail');

            if (!$userEmail) {
                return response()->json([
                    'message' => 'User email is required',
                    'error' => 'MISSING_EMAIL'
                ], 400);
            }

            // Find the agent
            $agent = User::where('email', $userEmail)->first();
            
            if (!$agent) {
                return response()->json([
                    'message' => 'Agent not found',
                    'error' => 'AGENT_NOT_FOUND'
                ], 404);
            }

            // Get agent's parking slots
            $parkingSlots = ParkingSlot::where('agent_id', $agent->id)->get();
            
            if ($parkingSlots->isEmpty()) {
                return response()->json([
                    'message' => 'No parking slots found for this agent',
                    'check_ins' => []
                ], 200);
            }

            $parkingSlotIds = $parkingSlots->pluck('id');

            // Get slots for these parking slots
            $slots = Slot::whereIn('parking_slot_id', $parkingSlotIds)->get();
            $slotIds = $slots->pluck('id');

            // Build check-ins query with joins to get location info
            $checkInsQuery = DB::table('check_ins')
                ->join('slots', 'check_ins.slot_id', '=', 'slots.id')
                ->join('parking_slots', 'slots.parking_slot_id', '=', 'parking_slots.id')
                ->whereIn('check_ins.slot_id', $slotIds)
                ->select(
                    'check_ins.*',
                    'slots.slot_number',
                    'parking_slots.location_name',
                    'parking_slots.city',
                    'parking_slots.sub_city',
                    'parking_slots.woreda'
                );

            // Apply date filters if provided
            if ($startDate) {
                $checkInsQuery->whereDate('check_ins.check_in_time', '>=', $startDate);
            }
            if ($endDate) {
                $checkInsQuery->whereDate('check_ins.check_in_time', '<=', $endDate);
            }

            $checkIns = $checkInsQuery->orderBy('check_ins.check_in_time', 'desc')->get();

            return response()->json([
                'success' => true,
                'message' => 'Check-in report retrieved successfully',
                'data' => [
                    'check_ins' => $checkIns,
                    'total_count' => $checkIns->count()
                ]
            ], 200);

        } catch (\Exception $e) {
            \Log::error('Error in getCheckInReport: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to retrieve check-in report',
                'error' => 'SERVER_ERROR'
            ], 500);
        }
    }

    /**
     * Get payment report for an agent by date range
     */
    public function getPaymentReport(Request $request)
    {
        try {
            $email = $request->input('email');
            $startDate = $request->input('start_date');
            $endDate = $request->input('end_date');

            if (!$email) {
                return response()->json([
                    'message' => 'Email is required',
                    'error' => 'MISSING_EMAIL'
                ], 400);
            }

            // Find the agent
            $agent = User::where('email', $email)->first();
            
            if (!$agent) {
                return response()->json([
                    'message' => 'Agent not found',
                    'error' => 'AGENT_NOT_FOUND'
                ], 404);
            }

            // Get agent's parking slots
            $parkingSlots = ParkingSlot::where('agent_id', $agent->id)->get();
            
            if ($parkingSlots->isEmpty()) {
                return response()->json([
                    'success' => true,
                    'message' => 'No parking slots found for this agent',
                    'data' => [
                        'payments' => [],
                        'summary' => [
                            'total_amount' => 0,
                            'total_payments' => 0
                        ]
                    ]
                ], 200);
            }

            $parkingSlotIds = $parkingSlots->pluck('id');

            // Build payments query with joins to get location info
            $paymentsQuery = DB::table('payments')
                ->join('parking_slots', 'payments.parking_slot_id', '=', 'parking_slots.id')
                ->whereIn('payments.parking_slot_id', $parkingSlotIds)
                ->select(
                    'payments.*',
                    'parking_slots.location_name',
                    'parking_slots.city',
                    'parking_slots.sub_city',
                    'parking_slots.woreda'
                );

            // Apply date filters if provided
            if ($startDate) {
                $paymentsQuery->whereDate('payments.paid_at', '>=', $startDate);
            }
            if ($endDate) {
                $paymentsQuery->whereDate('payments.paid_at', '<=', $endDate);
            }

            $payments = $paymentsQuery->orderBy('payments.paid_at', 'desc')->get();

            // Calculate summary
            $totalAmount = $payments->sum('amount');
            $totalPayments = $payments->count();

            return response()->json([
                'success' => true,
                'message' => 'Payment report retrieved successfully',
                'data' => [
                    'payments' => $payments,
                    'summary' => [
                        'total_amount' => $totalAmount,
                        'total_payments' => $totalPayments,
                        'date_range' => [
                            'start_date' => $startDate,
                            'end_date' => $endDate
                        ]
                    ]
                ]
            ], 200);

        } catch (\Exception $e) {
            \Log::error('Error in getPaymentReport: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to retrieve payment report',
                'error' => 'SERVER_ERROR'
            ], 500);
        }
    }

    /**
     * Get comprehensive dashboard report for an agent
     */
    public function getDashboardReport(Request $request)
    {
        try {
            $email = $request->input('email');
            $startDate = $request->input('start_date', Carbon::now()->subDays(7)->format('Y-m-d'));
            $endDate = $request->input('end_date', Carbon::now()->format('Y-m-d'));

            if (!$email) {
                return response()->json([
                    'message' => 'Email is required',
                    'error' => 'MISSING_EMAIL'
                ], 400);
            }

            // Get all reports data
            $reservationsRequest = new Request(['email' => $email]);
            $checkInsRequest = new Request([
                'UserEmail' => $email,
                'start_date' => $startDate,
                'end_date' => $endDate
            ]);
            $paymentsRequest = new Request([
                'email' => $email,
                'start_date' => $startDate,
                'end_date' => $endDate
            ]);

            $reservationsResponse = $this->getActiveReservationsByAgent($reservationsRequest);
            $checkInsResponse = $this->getCheckInReport($checkInsRequest);
            $paymentsResponse = $this->getPaymentReport($paymentsRequest);

            $reservationsData = json_decode($reservationsResponse->getContent(), true);
            $checkInsData = json_decode($checkInsResponse->getContent(), true);
            $paymentsData = json_decode($paymentsResponse->getContent(), true);

            return response()->json([
                'message' => 'Dashboard report retrieved successfully',
                'data' => [
                    'reservations' => $reservationsData,
                    'check_ins' => $checkInsData,
                    'payments' => $paymentsData,
                    'summary' => [
                        'total_reservations' => $reservationsData['total_count'] ?? 0,
                        'total_check_ins' => $checkInsData['overall_stats']['total_check_ins'] ?? 0,
                        'currently_parked' => $checkInsData['overall_stats']['currently_parked'] ?? 0,
                        'total_revenue' => $paymentsData['summary']['total_amount'] ?? 0,
                        'date_range' => [
                            'start_date' => $startDate,
                            'end_date' => $endDate
                        ]
                    ]
                ]
            ], 200);

        } catch (\Exception $e) {
            \Log::error('Error in getDashboardReport: ' . $e->getMessage());
            return response()->json([
                'message' => 'Failed to retrieve dashboard report',
                'error' => 'SERVER_ERROR'
            ], 500);
        }
    }
}