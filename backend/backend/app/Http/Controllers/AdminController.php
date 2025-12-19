<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Carbon\Carbon;

class AdminController extends Controller
{
    /**
     * Get customer check-in activity for admin
     * Counts how many times customers have checked in by plate number and date range
     */
    public function getCustomerCheckinActivity(Request $request): JsonResponse
    {
        $request->validate([
            'start_date' => 'required|date',
            'end_date' => 'required|date|after_or_equal:start_date'
        ]);

        try {
            $startDate = Carbon::parse($request->start_date)->startOfDay();
            $endDate = Carbon::parse($request->end_date)->endOfDay();

            // Get customer check-in activity with customer info
            $customerActivity = DB::table('check_ins')
                ->join('cars', 'check_ins.car_id', '=', 'cars.plate_number')
                ->leftJoin('customers', 'cars.plate_number', '=', 'customers.plate_number')
                ->whereBetween('check_ins.check_in_time', [$startDate, $endDate])
                ->select(
                    'customers.full_name as customer_name',
                    'customers.phone as customer_phone',
                    'check_ins.car_id as plate_number',
                    DB::raw('COUNT(*) as checkin_count')
                )
                ->groupBy('customers.full_name', 'customers.phone', 'check_ins.car_id')
                ->orderBy('checkin_count', 'desc')
                ->get();

            // Group by customer to get total counts per customer
            $customerSummary = [];
            foreach ($customerActivity as $activity) {
                $customerKey = $activity->customer_name ?: 'Unknown Customer';
                
                if (!isset($customerSummary[$customerKey])) {
                    $customerSummary[$customerKey] = [
                        'customer_name' => $activity->customer_name ?: 'N/A',
                        'customer_phone' => $activity->customer_phone ?: 'N/A',
                        'total_checkins' => 0,
                        'cars' => []
                    ];
                }
                
                $customerSummary[$customerKey]['total_checkins'] += $activity->checkin_count;
                $customerSummary[$customerKey]['cars'][] = [
                    'plate_number' => $activity->plate_number,
                    'checkin_count' => $activity->checkin_count
                ];
            }

            // Convert to indexed array and sort by total check-ins
            $result = array_values($customerSummary);
            usort($result, function($a, $b) {
                return $b['total_checkins'] - $a['total_checkins'];
            });

            return response()->json([
                'message' => 'Customer check-in activity retrieved successfully',
                'period' => [
                    'start_date' => $startDate->toDateString(),
                    'end_date' => $endDate->toDateString()
                ],
                'customers' => $result,
                'total_customers_found' => count($result)
            ]);

        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Failed to retrieve customer check-in activity',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    /**
     * Get customer reservation activity for admin
     * Counts customer reservations by status and date range
     */
    public function getCustomerReservationActivity(Request $request): JsonResponse
    {
        $request->validate([
            'start_date' => 'required|date',
            'end_date' => 'required|date|after_or_equal:start_date',
            'status' => 'required|in:active,cancelled,expired,checked_in'
        ]);

        try {
            $startDate = Carbon::parse($request->start_date)->startOfDay();
            $endDate = Carbon::parse($request->end_date)->endOfDay();
            $status = $request->status;

            // Get customer reservation activity with customer info
            $customerActivity = DB::table('reservations')
                ->join('cars', 'reservations.plate_number', '=', 'cars.plate_number')
                ->leftJoin('customers', 'cars.plate_number', '=', 'customers.plate_number')
                ->where('reservations.status', $status)
                ->whereBetween('reservations.reserved_at', [$startDate, $endDate])
                ->select(
                    'customers.full_name as customer_name',
                    'customers.phone as customer_phone',
                    'reservations.plate_number',
                    DB::raw('COUNT(*) as reservation_count')
                )
                ->groupBy('customers.full_name', 'customers.phone', 'reservations.plate_number')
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
                        'cars' => []
                    ];
                }
                
                $customerSummary[$customerKey]['total_reservations'] += $activity->reservation_count;
                $customerSummary[$customerKey]['cars'][] = [
                    'plate_number' => $activity->plate_number,
                    'reservation_count' => $activity->reservation_count
                ];
            }

            // Convert to indexed array and sort by total reservations
            $result = array_values($customerSummary);
            usort($result, function($a, $b) {
                return $b['total_reservations'] - $a['total_reservations'];
            });

            return response()->json([
                'message' => 'Customer reservation activity retrieved successfully',
                'period' => [
                    'start_date' => $startDate->toDateString(),
                    'end_date' => $endDate->toDateString()
                ],
                'status' => $status,
                'customers' => $result,
                'total_customers_found' => count($result)
            ]);

        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Failed to retrieve customer reservation activity',
                'error' => $e->getMessage()
            ], 500);
        }
    }
}