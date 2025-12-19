<?php

namespace App\Http\Controllers;
use Illuminate\Support\Facades\DB;
use App\Models\Slot;
use App\Models\Customer;
use App\Models\CheckIn;
use App\Models\Reservation;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Response;
use Illuminate\Http\JsonResponse;
use App\Models\Car;
use Illuminate\Support\Facades\Hash;

class CustomerController extends Controller
{
    public function register(Request $request)
    {
        $validated = $request->validate([
            'full_name' => 'required|string|max:255',
            'email' => 'required|string|email|max:255|unique:customers',
            'password' => 'required|min:6|confirmed',
            'phone' => 'required|string|max:15',
            'address' => 'nullable|string|max:255',
            'plate_number' => 'required|string|exists:cars,plate_number|unique:customers',
            'unique_number' => 'required|string|max:50',
        ]);
    
        // Check if email already exists in customers table
        if (Customer::where('email', $validated['email'])->exists()) {
            return response()->json([
                'status' => 'error',
                'message' => 'The email is already registered with another customer.'
            ], 409); // 409 Conflict
        }
    
        // Check if plate_number already exists in customers table
        if (Customer::where('plate_number', $validated['plate_number'])->exists()) {
            return response()->json([
                'status' => 'error',
                'message' => 'The plate number is already registered with another customer.'
            ], 409); // 409 Conflict
        }
    
        // Verify car exists and unique_number matches
        $car = Car::where('plate_number', $validated['plate_number'])
                  ->where('unique_number', $validated['unique_number'])
                  ->first();
    
        if (!$car) {
            return response()->json([
                'status' => 'error',
                'message' => 'No matching car found with the provided info. Please check your info and try again.'
            ], 404);
        }
    
        // Create customer
        $customer = Customer::create([
            'full_name' => $validated['full_name'],
            'email' => $validated['email'],
            'password' => Hash::make($validated['password']),
            'phone' => $validated['phone'],
            'address' => $validated['address'] ?? null,
            'plate_number' => $validated['plate_number'],
        ]);
    
        return response()->json([
            'status' => 'success',
            'message' => 'Customer registered successfully',
            'data' => $customer,
        ], 201);
    }
    
/**
     * Get car activity records by plate number
     * Returns all check-in records for a specific car
     * 
     * @param Request $request
     * @return JsonResponse
     */
    

     public function getCarCheckInActivity(Request $request): \Illuminate\Http\JsonResponse
     {
         try {
             $email = $request->input('email');
             $perPage = (int) ($request->input('per_page') ?? 10);
             $page = (int) ($request->input('page') ?? 1);

             if (!$email) {
                 return response()->json(['error' => 'Email is required'], 400);
             }

             // Find customer by email
             $customer = Customer::where('email', $email)->first();

             if (!$customer) {
                 return response()->json(['error' => 'Customer not found'], 404);
             }

             // Find car by plate_number
             $car = Car::where('plate_number', $customer->plate_number)->first();

             if (!$car) {
                 return response()->json(['error' => 'Car not found for this customer'], 404);
             }

             // Base query for this car's check-ins (no relationships used)
            $baseQuery = CheckIn::where('car_id', $car->plate_number)
                ->orderByDesc('check_in_time');

            // Totals across all records for this car
            $allForTotals = (clone $baseQuery)->get();
            $totalCheckIns = $allForTotals->where('has_check_in', true)->count();
            $totalCheckOuts = $allForTotals->whereNotNull('check_out_time')->count();

            // Paginate results with slot_number via left join (no model relation required)
            $paginator = CheckIn::leftJoin('slots', 'check_ins.slot_id', '=', 'slots.id')
                ->where('check_ins.car_id', $car->plate_number)
                ->orderByDesc('check_ins.check_in_time')
                ->select('check_ins.*', 'slots.slot_number')
                ->paginate($perPage, ['*'], 'page', $page);

            // Format check-in records with slot_number
            $formattedCheckIns = collect($paginator->items())->map(function ($checkIn) {
                return [
                    
                    'car_id' => $checkIn->car_id,
                    'slot_number' => $checkIn->slot_number ?? null,
                    'check_in_time' => $checkIn->check_in_time ? \Carbon\Carbon::parse($checkIn->check_in_time)->toDateTimeString() : null,
                    'check_out_time' => $checkIn->check_out_time ? \Carbon\Carbon::parse($checkIn->check_out_time)->toDateTimeString() : null,
                    'has_check_in' => (bool) $checkIn->has_check_in,
                ];
            });

             return response()->json([
                 'car' => [
                     'plate_number' => $car->plate_number,
                     'make' => $car->make,
                     'model' => $car->model,
                     'color' => $car->color,
                 ],
                 'total_check_ins' => $totalCheckIns,
                 'total_check_outs' => $totalCheckOuts,
                 'check_ins' => $formattedCheckIns,
                 'meta' => [
                     'current_page' => $paginator->currentPage(),
                     'per_page' => $paginator->perPage(),
                     'total' => $paginator->total(),
                     'last_page' => $paginator->lastPage(),
                 ],
             ]);
         } catch (\Exception $e) {
             return response()->json(['error' => 'Failed to fetch car activity: ' . $e->getMessage()], 500);
         }
     }
     



public function getReservationActivity(Request $request): JsonResponse
{
    try {
        $email = $request->input('email'); 

        if (!$email) {
            return response()->json([
                'error' => 'Email is required'
            ], 400);
        }

        // Get customer's plate number
        $customer = Customer::where('email', $email)->first();
        if (!$customer) {
            return response()->json([
                'error' => 'Customer not found'
            ], 404);
        }

        // Pagination params
        $perPage = (int) ($request->input('per_page', 5));
        $page = (int) ($request->input('page', 1));

        // Build paginated query with slot_number via left join
        $paginator = Reservation::leftJoin('slots', 'reservations.slot_id', '=', 'slots.id')
            ->where('reservations.plate_number', $customer->plate_number)
            ->orderByDesc('reservations.created_at')
            ->select('reservations.*', 'slots.slot_number')
            ->paginate($perPage, ['*'], 'page', $page);

        $items = collect($paginator->items());

        // Format reservations
        $formattedReservations = $items->map(function ($reservation) {
            return [
                'id' => $reservation->id,
                'plate_number' => $reservation->plate_number,
                'slot_number' => $reservation->slot_number ?? null,
                'status' => $reservation->status,
                'reserved_at' => isset($reservation->reserved_at) && $reservation->reserved_at ? \Carbon\Carbon::parse($reservation->reserved_at)->toDateTimeString() : null,
                'expires_at' => isset($reservation->expires_at) && $reservation->expires_at ? \Carbon\Carbon::parse($reservation->expires_at)->toDateTimeString() : null,
            ];
        });

        // Count by status across all reservations for this plate_number (not just current page)
        $statusCounts = [
            'active' => Reservation::where('plate_number', $customer->plate_number)->where('status', 'active')->count(),
            'cancelled' => Reservation::where('plate_number', $customer->plate_number)->where('status', 'cancelled')->count(),
            'expired' => Reservation::where('plate_number', $customer->plate_number)->where('status', 'expired')->count(),
            'checked_in' => Reservation::where('plate_number', $customer->plate_number)->where('status', 'checked_in')->count(),
        ];

        return response()->json([
            'plate_number' => $customer->plate_number,
            'reservations' => $formattedReservations,
            'status_counts' => $statusCounts,
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ]);

    } catch (\Exception $e) {
        return response()->json([
            'error' => 'Failed to fetch reservation activity: ' . $e->getMessage()
        ], 500);
    }
}

    /**
     * Get customer by plate number
     */
    public function getByPlate(Request $request)
    {
        try {
            $validated = $request->validate([
                'plate_number' => 'required|string'
            ]);

            $plateNumber = strtoupper(trim($validated['plate_number']));

            // First try to find customer by plate number
            $customer = Customer::where('plate_number', $plateNumber)->first();

            if ($customer) {
                return response()->json([
                    'message' => 'Customer found',
                    'customer' => [
                        'id' => $customer->id,
                        'first_name' => $customer->first_name ?? '',
                        'middle_name' => $customer->middle_name ?? '',
                        'last_name' => $customer->last_name ?? '',
                        'full_name' => $customer->full_name ?? '',
                        'email' => $customer->email,
                        'phone' => $customer->phone,
                        'plate_number' => $customer->plate_number
                    ]
                ], 200);
            }

            // If not found in customers, try to find in cars table
            $car = Car::where('plate_number', $plateNumber)->first();

            if ($car) {
                return response()->json([
                    'message' => 'Car found but no customer registered',
                    'customer' => null,
                    'car' => [
                        'plate_number' => $car->plate_number,
                        'make' => $car->make,
                        'model' => $car->model,
                        'color' => $car->color
                    ]
                ], 200);
            }

            return response()->json([
                'message' => 'No customer or car found with this plate number',
                'customer' => null
            ], 404);

        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Failed to fetch customer',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    /**
     * Get customer by plate number (URL parameter version for reports)
     */
    public function getByPlateNumber($plateNumber)
    {
        try {
            $plateNumber = strtoupper(trim($plateNumber));

            // First try to find customer by plate number
            $customer = Customer::where('plate_number', $plateNumber)->first();

            if ($customer) {
                return response()->json([
                    'message' => 'Customer found',
                    'customer' => [
                        'id' => $customer->id,
                        'full_name' => $customer->full_name ?? '',
                        'email' => $customer->email,
                        'phone' => $customer->phone,
                        'plate_number' => $customer->plate_number
                    ]
                ], 200);
            }

            // If not found in customers, try to find in cars table
            $car = Car::where('plate_number', $plateNumber)->first();

            if ($car) {
                return response()->json([
                    'message' => 'Car found but no customer registered',
                    'customer' => null,
                    'car' => [
                        'plate_number' => $car->plate_number,
                        'make' => $car->make,
                        'model' => $car->model,
                        'color' => $car->color
                    ]
                ], 200);
            }

            return response()->json([
                'message' => 'No customer or car found with this plate number',
                'customer' => null
            ], 404);

        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Failed to fetch customer',
                'error' => $e->getMessage()
            ], 500);
        }
    }
   
}











// /** public function register(Request $request)
//     {
//         $validated = $request->validate(Customer::getValidationRules());

//         try {
//             $customer = Customer::create($validated);
            
//             return Response::json([
//                 'message' => 'Customer registered successfully',
//                 'customer' => $customer
//             ], 201);
//         } catch (\Exception $e) {
//             return Response::json([
//                 'message' => 'Failed to register customer',
//                 'error' => $e->getMessage()
//             ], 500);
//         }
//     }

//     /**
//      * Get customer by phone number
//      */
//     public function getByPhone(Request $request)
//     {
//         $validated = $request->validate([
//             'phone_number' => 'required|string|size:10|exists:customers,phone_number'
//         ]);

//         $customer = Customer::where('phone_number', $validated['phone_number'])
//             ->with('car')
//             ->first();

//         if (!$customer) {
//             return Response::json([
//                 'message' => 'Customer not found'
//             ], 404);
//         }

//         return Response::json($customer);
//     } */