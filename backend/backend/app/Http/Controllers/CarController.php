<?php

namespace App\Http\Controllers;

use App\Models\Car;
use App\Models\Customer;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use App\Mail\CarRegistrationMail;
use Laravel\Sanctum\HasApiTokens;

class CarController extends Controller
{
    use HasApiTokens;

    /**
     * Generate a unique 6-character alphanumeric unique number
     */
    private function generateUniqueNumber(): string
    {
        do {
            // Generate 6-character alphanumeric string
            $uniqueNumber = strtoupper(substr(str_shuffle('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'), 0, 6));
            
            // Check if this unique number already exists
            $exists = Car::where('unique_number', $uniqueNumber)->exists();
        } while ($exists);
        
        return $uniqueNumber;
    }

    /**
     * Register a new car and customer in the system.
     */
    public function store(Request $request): JsonResponse
    {
        // Validate input for both car and customer
        $validated = $request->validate([
            // Car fields
            'plate_number' => 'required|string|max:20|unique:cars,plate_number',
            'make' => 'required|string|max:50',
            'model' => 'required|string|max:50',
            'color' => 'required|string|max:20',
            'unique_number' => 'nullable|string|max:6|unique:cars,unique_number',
            
            // Customer fields
            'full_name' => 'required|string|max:255',
            'email' => 'required|string|email|max:255|unique:customers,email',
            'phone' => 'required|string|max:20',
            'address' => 'required|string|max:255',
            'password' => 'required|string|min:8|confirmed',
        ]);

        // Start database transaction
        try {
            // Generate unique number if not provided
            if (empty($validated['unique_number'])) {
                $validated['unique_number'] = $this->generateUniqueNumber();
            }
            
            // Create the car first
            $car = Car::create([
                'plate_number' => strtoupper(trim($validated['plate_number'])),
                'make' => $validated['make'],
                'model' => $validated['model'],
                'color' => $validated['color'],
                'unique_number' => $validated['unique_number'],
            ]);

            // Create the customer and associate with the car
            $customer = Customer::create([
                'plate_number' => $validated['plate_number'],
                'full_name' => $validated['full_name'],
                'email' => $validated['email'],
                'phone' => $validated['phone'],
                'address' => $validated['address'],
                'password' => bcrypt($validated['password']),
            ]);

            // Attempt to send registration email (non-blocking)
            $emailSent = false;
            try {
                Mail::to($customer->email)->send(new CarRegistrationMail(
                    $customer->full_name,
                    $car->plate_number,
                    $car->unique_number,
                    // Send plain password from the original request - caution: we don't store plain passwords
                    $request->password
                ));
                $emailSent = true;
            } catch (\Exception $mailEx) {
                // Log the mail failure but do not fail registration
                logger()->error('Car registration email failed: ' . $mailEx->getMessage(), ['email' => $customer->email]);
            }

            return response()->json([
                'message' => 'Car and customer registered successfully!',
                'car' => $car,
                'customer' => [
                    'plate_number' => $customer->plate_number,
                    'full_name' => $customer->full_name,
                    'email' => $customer->email,
                    'phone' => $customer->phone,
                    'address' => $customer->address,
                ],
                'unique_number_generated' => empty($request->unique_number),
                'unique_number' => $car->unique_number,
                'email_sent' => $emailSent
            ], 201);

        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Registration failed',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    /**
     * Update an existing car and optionally transfer ownership.
     */
    public function update(Request $request, $plateNumber): JsonResponse
    {
        try {
            // Find the car by plate number
            $car = Car::where('plate_number', $plateNumber)->first();

            if (!$car) {
                return response()->json([
                    'message' => 'Car not found'
                ], 404);
            }

            // Validate the request
            $validated = $request->validate([
                // Car fields
                'make' => 'sometimes|required|string|max:50',
                'model' => 'sometimes|required|string|max:50',
                'color' => 'sometimes|required|string|max:20',
                'unique_number' => 'sometimes|required|string|max:6|unique:cars,unique_number,' . $plateNumber . ',plate_number',
                
                // Customer transfer fields (optional)
                'transfer_ownership' => 'sometimes|boolean',
                'new_customer' => 'sometimes|array',
                'new_customer.full_name' => 'required_if:transfer_ownership,true|string|max:255',
                'new_customer.email' => 'required_if:transfer_ownership,true|string|email|max:255|unique:customers,email',
                'new_customer.phone' => 'required_if:transfer_ownership,true|string|max:20',
                'new_customer.address' => 'required_if:transfer_ownership,true|string|max:255',
                'new_customer.password' => 'required_if:transfer_ownership,true|string|min:8|confirmed',
            ]);

            // Start database transaction
            DB::beginTransaction();

            // Update car details
            $carData = collect($validated)->only(['make', 'model', 'color', 'unique_number'])->toArray();
            if (!empty($carData)) {
                $car->update($carData);
            }

            // Handle customer transfer if requested
            if (isset($validated['transfer_ownership']) && $validated['transfer_ownership']) {
                // Generate new unique number for ownership transfer
                $newUniqueNumber = $this->generateUniqueNumber();
                $car->unique_number = $newUniqueNumber;
                $car->save();
                
                // Delete existing customer
                $existingCustomer = Customer::where('plate_number', $plateNumber)->first();
                if ($existingCustomer) {
                    $existingCustomer->delete();
                }

                // Create new customer
                $newCustomer = Customer::create([
                    'plate_number' => $plateNumber,
                    'full_name' => $validated['new_customer']['full_name'],
                    'email' => $validated['new_customer']['email'],
                    'phone' => $validated['new_customer']['phone'],
                    'address' => $validated['new_customer']['address'],
                    'password' => bcrypt($validated['new_customer']['password']),
                ]);
            }

            DB::commit();

            // Reload car with customer data
            $car = Car::with(['customer' => function($query) {
                $query->select('plate_number', 'full_name', 'phone', 'email', 'address');
            }])->where('plate_number', $plateNumber)->first();
            // By default, no ownership email sent
            $ownershipEmailSent = false;

            // If ownership was transferred, attempt to send registration email to the new owner
            if (isset($validated['transfer_ownership']) && $validated['transfer_ownership'] && isset($newCustomer)) {
                try {
                    // We don't store plaintext password; use the provided new_customer.password from the request to email
                    $plainPassword = $validated['new_customer']['password'] ?? null;

                    Mail::to($newCustomer->email)->send(new CarRegistrationMail(
                        $newCustomer->full_name,
                        $car->plate_number,
                        $car->unique_number,
                        $plainPassword
                    ));

                    $ownershipEmailSent = true;
                } catch (\Exception $mailEx) {
                    // Log the failure but don't roll back the transfer
                    logger()->error('Ownership transfer email failed: ' . $mailEx->getMessage(), ['email' => $newCustomer->email, 'plate' => $plateNumber]);
                }
            }

            return response()->json([
                'message' => 'Car updated successfully' . 
                           (isset($validated['transfer_ownership']) && $validated['transfer_ownership'] ? 
                            ' and ownership transferred with new unique number: ' . $car->unique_number : ''),
                'car' => [
                    'plate_number' => $car->plate_number,
                    'make' => $car->make,
                    'model' => $car->model,
                    'color' => $car->color,
                    'unique_number' => $car->unique_number,
                    'created_at' => $car->created_at,
                    'updated_at' => $car->updated_at,
                    'customer_name' => $car->customer ? $car->customer->full_name : 'N/A',
                    'customer_phone' => $car->customer ? $car->customer->phone : 'N/A',
                    'customer' => $car->customer
                ],
                'ownership_transferred' => isset($validated['transfer_ownership']) && $validated['transfer_ownership'],
                'new_unique_number' => isset($validated['transfer_ownership']) && $validated['transfer_ownership'] ? $car->unique_number : null,
                'ownership_email_sent' => $ownershipEmailSent
            ], 200);

        } catch (\Illuminate\Validation\ValidationException $e) {
            DB::rollBack();
            return response()->json([
                'message' => 'Validation failed',
                'errors' => $e->errors()
            ], 422);
        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json([
                'message' => 'Update failed',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    /**
     * Delete a car.
     */
    public function destroy($plateNumber): JsonResponse
    {
        try {
            $car = Car::where('plate_number', $plateNumber)->first();
            
            if (!$car) {
                return response()->json([
                    'message' => 'Car not found'
                ], 404);
            }

            $car->delete();

            return response()->json([
                'message' => 'Car deleted successfully'
            ], 200);

        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Delete failed',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    /**
     * Search for a car by plate number.
     */
    public function search(Request $request): JsonResponse
    {
        try {
            $plateNumber = $request->query('plate_number');
            
            if (!$plateNumber) {
                return response()->json([
                    'message' => 'Plate number is required'
                ], 400);
            }

            $car = Car::with(['customer' => function($query) {
                $query->select('plate_number', 'full_name', 'phone', 'email', 'address');
            }])->where('plate_number', $plateNumber)->first();

            if (!$car) {
                return response()->json([
                    'message' => 'Car not found'
                ], 404);
            }

            return response()->json([
                'message' => 'Car found successfully',
                'data' => [
                    'plate_number' => $car->plate_number,
                    'make' => $car->make,
                    'model' => $car->model,
                    'color' => $car->color,
                    'unique_number' => $car->unique_number,
                    'created_at' => $car->created_at,
                    'updated_at' => $car->updated_at,
                    'customer' => $car->customer
                ]
            ], 200);

        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Search failed',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    /**
     * Verify car details including plate number and unique number.
     */
    public function verifyCar(Request $request): JsonResponse
    {
        // Validate the incoming request
        $validated = $request->validate([
            'plate_number' => 'required|string|max:20',
            'unique_number' => 'required|string|max:6',
        ]);

        // Check if car exists with both plate number and unique number
        $car = Car::where('plate_number', $validated['plate_number'])
            ->where('unique_number', $validated['unique_number'])
            ->first();

        if ($car) {
            return response()->json([
                'valid' => true,
                'car' => $car
            ]);
        } else {
            return response()->json([
                'valid' => false,
                'message' => 'Invalid combination of plate number and unique number'
            ], 404);
        }
    }

    /**
     * Resend registration email to the customer associated with a car's plate number.
     * This is non-blocking and will log failures. Returns 200 with email_sent boolean.
     */
    public function resendRegistrationEmail(Request $request, $plateNumber): JsonResponse
    {
        try {
            $customer = Customer::where('plate_number', $plateNumber)->first();

            if (!$customer) {
                return response()->json([
                    'message' => 'Customer not found for provided plate number'
                ], 404);
            }

            // Find the car to include unique number and plate
            $car = Car::where('plate_number', $plateNumber)->first();

            $emailSent = false;
            try {
                $plainPassword = null; // we don't store plaintext passwords; only send if provided via request
                if ($request->filled('plain_password')) {
                    $plainPassword = $request->input('plain_password');
                }

                Mail::to($customer->email)->send(new CarRegistrationMail(
                    $customer->full_name,
                    $car ? $car->plate_number : $plateNumber,
                    $car ? $car->unique_number : null,
                    $plainPassword
                ));
                $emailSent = true;
            } catch (\Exception $mailEx) {
                logger()->error('Resend registration email failed: ' . $mailEx->getMessage(), ['email' => $customer->email, 'plate' => $plateNumber]);
            }

            return response()->json([
                'message' => 'Resend attempt completed',
                'email_sent' => $emailSent
            ], 200);

        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Resend failed',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    /**
     * Diagnostic: try sending a registration email to an arbitrary address and return detailed result.
     * Expected request body: { email, full_name, plate_number, unique_number (optional), plain_password (optional) }
     */
    public function testSendMail(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => 'required|email',
            'full_name' => 'required|string',
            'plate_number' => 'required|string',
            'unique_number' => 'nullable|string',
            'plain_password' => 'nullable|string'
        ]);

        try {
            Mail::to($data['email'])->send(new CarRegistrationMail(
                $data['full_name'],
                $data['plate_number'],
                $data['unique_number'] ?? null,
                $data['plain_password'] ?? null
            ));

            return response()->json([
                'message' => 'Test email dispatched (no exception thrown).',
                'email' => $data['email']
            ], 200);

        } catch (\Exception $ex) {
            // Return the exception message so the client can diagnose the transport error
            logger()->error('Test send mail failed: ' . $ex->getMessage(), ['email' => $data['email']]);
            return response()->json([
                'message' => 'Test send failed',
                'error' => $ex->getMessage()
            ], 500);
        }
    }

    /**
     * Get paginated list of cars with customer data.
     */
    public function index(Request $request)
    {
        try {
            //called using the get method
            // Get pagination from the query parameters
            $page = $request->get('page', 1);
            $perPage = $request->get('per_page', 8);
            
            // Fetch cars with their associated customer data with pagination
// car::with('customer') specify the function customer inside car model the when it load only load the
// selected fields from the customer table
            $cars = Car::with(['customer' => function($query) {
                $query->select('plate_number', 'full_name', 'phone');
            }])
            ->orderBy('created_at', 'desc')
            /**$perPage → number of cars per page (from $request->get('per_page', 8))
                        Example: 8 → 8 cars per page
                        ['*'] → select all columns from the cars table
                        page' → the name of the query parameter for the page number
                        Example: /cars?page=2 → page 2
                        $page → the actual page to fetch (from $request->get('page', 1)) */
            ->paginate($perPage, ['*'], 'page', $page);
            
            // Transform the data to include customer info at the root level
            $transformedCars = $cars->getCollection()->map(function ($car) {
                return [
                    'plate_number' => $car->plate_number,
                    'make' => $car->make,
                    'model' => $car->model,
                    'color' => $car->color,
                    'unique_number' => $car->unique_number,
                    'created_at' => $car->created_at,
                    'updated_at' => $car->updated_at,
                    'customer_name' => $car->customer ? $car->customer->full_name : 'N/A',
                    'customer_phone' => $car->customer ? $car->customer->phone : 'N/A',
                    'customer' => $car->customer // Keep the nested structure as well for compatibility
                ];
            });
            
            // Replace the collection in the paginator
            $cars->setCollection($transformedCars);
            
            return response()->json([
                'data' => $cars->items(),
                'current_page' => $cars->currentPage(),
                'last_page' => $cars->lastPage(),
                'per_page' => $cars->perPage(),
                'total' => $cars->total(),
                'from' => $cars->firstItem(),
                'to' => $cars->lastItem(),
                'has_more_pages' => $cars->hasMorePages(),
                'prev_page_url' => $cars->previousPageUrl(),
                'next_page_url' => $cars->nextPageUrl()
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'error' => 'Failed to fetch cars',
                'message' => $e->getMessage()
            ], 500);
        }
    }

    /**
     * Autocomplete search for license plate numbers - optimized for reservation forms.
     * Returns partial matches with customer information for quick selection.
     */
    public function autocomplete(Request $request): JsonResponse
    {
        try {
            // Get search term from query parameters
            $searchTerm = $request->query('q', $request->query('plate_number', ''));
            
            // Validate minimum search length
            if (strlen($searchTerm) < 2) {
                return response()->json([
                    'success' => true,
                    'message' => 'Please enter at least 2 characters',
                    'cars' => [],
                    'total' => 0
                ], 200);
            }

            // Clean and normalize the search term
            $cleanSearchTerm = strtoupper(trim($searchTerm));
            
            // Search for cars with partial plate number matches
            $cars = Car::with(['customer' => function($query) {
                $query->select('plate_number', 'full_name', 'phone', 'email');
            }])
            ->where('plate_number', 'LIKE', '%' . $cleanSearchTerm . '%')
            ->orderBy('plate_number', 'asc')
            ->limit(8) // Limit results for better UX and performance
            ->get();

            // Transform data for autocomplete frontend
            $suggestions = $cars->map(function ($car) {
                return [
                    'id' => $car->plate_number, // Use plate_number as unique ID
                    'plate_number' => $car->plate_number,
                    'unique_number' => $car->unique_number,
                    'customer_name' => $car->customer ? $car->customer->full_name : null,
                    'phone_number' => $car->customer ? $car->customer->phone : null,
                    'customer_email' => $car->customer ? $car->customer->email : null,
                    'vehicle_info' => $car->make . ' ' . $car->model . ' (' . $car->color . ')',
                    'make' => $car->make,
                    'model' => $car->model,
                    'color' => $car->color
                ];
            });

            return response()->json([
                'success' => true,
                'message' => $suggestions->count() > 0 ? 'Cars found' : 'No matching cars found',
                'cars' => $suggestions,
                'total' => $suggestions->count(),
                'search_term' => $searchTerm
            ], 200);

        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Autocomplete search failed',
                'error' => $e->getMessage(),
                'cars' => [],
                'total' => 0
            ], 500);
        }
    }
}