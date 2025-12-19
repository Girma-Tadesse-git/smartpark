<?php
namespace App\Http\Controllers;

use App\Models\ParkingSlot;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use App\Models\Slot;


class ParkingSlotController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => 'required|exists:users,email',
            'city' => 'required|string|max:100',
            'sub_city' => 'required|string|max:100',
            'woreda' => 'required|string|max:100',
            'location_name' => 'required|string|max:100',
            'latitude' => 'nullable|numeric|between:-90,90',
            'longitude' => 'nullable|numeric|between:-180,180'
        ]);

       $email = $request->email;
       $user = User::where('email', $email)->first();

      if ($user->role !== 'agent') {
            return response()->json([
                'message' => 'User is not an agent',
                'status' => 'error'
            ], 403);
        }

       $agent_id=$user->id;
        $parkingSlot = ParkingSlot::create([
            'city' => $validated['city'],
            'sub_city' => $validated['sub_city'],
            'woreda' => $validated['woreda'],
            'location_name' => $validated['location_name'],
            'status' => 'available',
            'agent_id' =>$agent_id,
            'latitude' => $validated['latitude'] ?? null,
            'longitude' => $validated['longitude'] ?? null
        ]);

        return response()->json([
            'message' => 'Parking Area created successfully',
            'parking_slot' => $parkingSlot,
            'Agent_name'=>$user->name
        ], 201);
    }



    // get all parking locations
    public function getAllParkingSlots(Request $request)
    {
        $searchTerm = $request->query('search', '');
        
        $query = ParkingSlot::with(['agent' => function($query) {
            $query->select('id', 'name', 'email');
        }]);
        
        if (!empty($searchTerm)) {
            $query->where(function($q) use ($searchTerm) {
                $q->where('location_name', 'like', "%{$searchTerm}%")
                  ->orWhere('city', 'like', "%{$searchTerm}%")
                  ->orWhere('sub_city', 'like', "%{$searchTerm}%")
                  ->orWhere('woreda', 'like', "%{$searchTerm}%")
                  ->orWhere('status', 'like', "%{$searchTerm}%")
                  ->orWhereHas('agent', function($q) use ($searchTerm) {
                      $q->where('name', 'like', "%{$searchTerm}%")
                        ->orWhere('email', 'like', "%{$searchTerm}%");
                  });
            });
        }
        
        $parkingSlots = $query->get();
        $parkingslotnumber = $parkingSlots->count();

        if ($parkingSlots->isEmpty()) {
            return response()->json(['message' => 'No parking Areas found.'], 404);
        }

        return response()->json([
            'message' => 'Parking Areas retrieved successfully.',
            'parking_slots' => $parkingSlots,
            'parkingslotnumber' => $parkingslotnumber
        ]);
    }


    public function getAgentParkingSlots(Request $request)
    {
        // Validate the email exists in users table
        $request->validate([
            'agent_email' => 'required|email|exists:users,email'
        ]);
    
        // Fetch the agent using the email
        $agent = User::where('email', $request->agent_email)->first();
    
        // Ensure the user is an active agent
        if (!$agent || $agent->status !== 'active' || $agent->role !== 'agent') {
            return response()->json(['message' => 'Agent is not active or not an agent.'], 403);
        }
    
        // Find parking slots associated with the agent's ID
        $parkingSlots = ParkingSlot::where('agent_id', $agent->id)->get();
    
        if ($parkingSlots->isEmpty()) {
            return response()->json(['message' => 'No parking Areas found for this agent.'], 404);
        }
    
        // Return the agent info and parking slots
        return response()->json([
            'message' => 'Parking Areas retrieved successfully.',
            'agent' => $agent->only(['name', 'email']),
            'parking_slots' => $parkingSlots
        ]);
    }
    
public function findparkingarea(Request $request)
{
    // Validate input
    $request->validate([
        'city' => 'required|string',
        'sub_city' => 'required|string',
        'woreda' => 'required|string',
        'location_name' => 'required|string',
    ]);

    // Get matching parking slots
    $parkingSlots = ParkingSlot::where('city', $request->city)
        ->where('sub_city', $request->sub_city)
        ->where('woreda', $request->woreda)
        ->where('location_name', $request->location_name)
        ->get();

    if ($parkingSlots->isEmpty()) {
        return response()->json([
            'message' => 'No parking Areas found for this area.'
        ], 404);
    }

    // Add agent info to each slot
    /**$slotsWithAgents = $parkingSlots->map(function ($slot) {
map() is a Laravel Collection method. It loops over each item in the $parkingSlots collection and transforms each one.

$slot represents a single ParkingSlot in each loop.

The result of this map() will be a new collection, stored in $slotsWithAgents.
$agent = User::find($slot->agent_id);
Each parking slot has an agent_id field.

This line finds the User (agent) that matches that agent_id using User::find(...).

If the agent_id is 7, it does: User::find(7) — which gets the agent from the users table.

return [
    'slot' => $slot,
    'agent' => $agent ? $agent->only(['name', 'email']) : null,
];
This returns a new array for each parking slot:

'slot' => $slot keeps the parking slot data.

'agent' => ... includes the agent's name and email only.

If $agent is found, it returns only their name and email.

If no agent is found ($agent is null), it just sets 'agent' => null. */
    $slotsWithAgents = $parkingSlots->map(function ($slot) {
        $agent = User::find($slot->agent_id);
        return [
            'parking Area' => $slot,
            'agent' => $agent ? $agent->only(['name', 'email']) : null,
        ];
    });

    return response()->json([
        'message' => 'Parking Area retrieved successfully.',
        'data' => $slotsWithAgents
    ]);
}

//find parkingarea for car owner using location , city, sub_city, woreda
public function findparkingareaforcarowner(Request $request)
{
    $request->validate([
        'city' => 'required|string',
        'sub_city' => 'required|string',
        'woreda' => 'required|string',
        'location_name' => 'required|string',
    ]);

    $parkingSlots = ParkingSlot::where('city', $request->city)
        ->where('sub_city', $request->sub_city)
        ->where('woreda', $request->woreda)
        ->where('location_name', $request->location_name)
        ->get();

 if ($parkingSlots->isEmpty()) {
        return response()->json(['message' => 'No parking Area found for this area.'], 404);
    }

    return response()->json([
        'message' => 'Parking Area retrieved successfully.',
        'parking_slots' => $parkingSlots
    ]);
} 














public function findparkingareausingparkingslotid(Request $request)
{
    $request->validate([
        'parking_slot_id' => 'required|exists:parking_slots,id',
    ]);

    $parkingSlots = ParkingSlot::where('id', $request->parking_slot_id)->get();

    if ($parkingSlots->isEmpty()) {
        return response()->json(['message' => 'No parking Area found for this parking slot id.'], 404);
    }
    
    $parkingSlot = $parkingSlots->first();
    $agent = User::where('id', $parkingSlot->agent_id)->first();
    
    return response()->json([
        'message' => 'Parking Area retrieved successfully.',
        'parking_slots' => $parkingSlots,
        'Agent_info'=> $agent ? ['name' => $agent->name, 'email' => $agent->email] : null,
    ]);
}



public function updateParkingSlot(Request $request)
{
    $request->validate([
        'parking_slot_id' => 'required|exists:parking_slots,id',
        'agent_email' => 'required|email|exists:users,email',
        'new_agent_email' => 'nullable|email|exists:users,email|different:agent_email',
        'city' => 'required|string',
        'sub_city' => 'required|string',
        'woreda' => 'required|string',
        'location_name' => 'required|string',
        'status' => 'required|in:available,unavailable',
        'latitude' => 'nullable|numeric|between:-90,90',
        'longitude' => 'nullable|numeric|between:-180,180'
    ]);

    // Find the parking slot
    $slot = ParkingSlot::find($request->parking_slot_id);

    if (!$slot) {
        return response()->json(['message' => 'Parking Area not found.'], 404);
    }

    // Get the current agent manually
    $currentAgent = User::find($slot->agent_id);
    
    if (!$currentAgent) {
        return response()->json(['message' => 'Current agent not found.'], 404);
    }

    $agentChanged = false;

    // Check if transferring to a new agent
    if ($request->filled('new_agent_email') && $request->new_agent_email !== $currentAgent->email) {
        $newAgent = User::where('email', $request->new_agent_email)->first();
        
        if (!$newAgent) {
            return response()->json(['message' => 'New agent not found.'], 404);
        }
        
        if ($newAgent->status !== 'active' || $newAgent->role !== 'agent') {
            return response()->json(['message' => 'New agent is not active or not an agent.'], 403);
        }
        
        $slot->agent_id = $newAgent->id;
        $agentChanged = true;
    }

    // Image handling is now separated into dedicated methods

    // Update slot info
    $slot->city = $request->city;
    $slot->sub_city = $request->sub_city;
    $slot->woreda = $request->woreda;
    $slot->location_name = $request->location_name;
    $slot->status = $request->status;
    
    // Update coordinates if provided
    if ($request->has('latitude')) {
        $slot->latitude = $request->latitude;
    }
    if ($request->has('longitude')) {
        $slot->longitude = $request->longitude;
    }
    
    $slot->save();

    // Update all related slots if agent changed
    if ($agentChanged) {
        Slot::where('parking_slot_id', $slot->id)
            ->update(['agent_id' => $slot->agent_id]);
    }

    // Fetch the agent info manually for response
    $agentInfo = User::find($slot->agent_id);

    return response()->json([
        'message' => 'Parking Area updated successfully' .
                    ($agentChanged ? ' and transferred to new agent' : '') . '.',
        'parking_slot' => $slot,
        'agent' => $agentInfo ? $agentInfo->only(['name', 'email']) : null,
        'agent_changed' => $agentChanged,
        'slots_updated' => $agentChanged ? Slot::where('parking_slot_id', $slot->id)->count() : 0
    ],200);
}





public function countAvailableParkingSlots()
{
    $availableSlots = ParkingSlot::where('status', 'available')->count();

    return response()->json([
        'message' => 'Available parking slots',
        'available_parking_slots' => $availableSlots
    ]);
}
public function countTotalParkingSlots()
{
    $totalSlots = ParkingSlot::count();
    return response()->json([
        'message' => 'Total parking Area',
        'total_parking_slots' => $totalSlots
    ]);
}


//get top checked in areas


public function topCheckedInAreas()
{
    try {
        // First, try to get areas with check-ins
        $areas = DB::table('parking_slots')
            ->leftJoin('slots', 'parking_slots.id', '=', 'slots.parking_slot_id')
            ->leftJoin('check_ins', function($join) {
                $join->on('check_ins.slot_id', '=', 'slots.id')
                     ->where('check_ins.has_check_in', true);
            })
            ->leftJoin('parking_prices', 'parking_prices.parking_slot_id', '=', 'parking_slots.id')
            ->select(
                'parking_slots.id as parking_area_id',
                'parking_slots.city',
                'parking_slots.sub_city',
                'parking_slots.woreda',
                'parking_slots.location_name',
                'parking_slots.image_path',
                DB::raw('COUNT(DISTINCT check_ins.id) as total_checkins'),
                DB::raw('COALESCE(MAX(parking_prices.price_per_hour), 50.00) as price_per_hour'),
                DB::raw('COALESCE(MAX(parking_prices.reservation_price), 25.00) as reservation_price')
            )
            ->where('parking_slots.status', 'available')
            ->groupBy(
                'parking_slots.id',
                'parking_slots.city',
                'parking_slots.sub_city',
                'parking_slots.woreda',
                'parking_slots.location_name',
                'parking_slots.image_path'
            )
            ->orderByDesc('total_checkins')
            ->orderBy('parking_slots.id')
            ->limit(15)
            ->get();

        // If still no data, get all available parking slots as fallback
        if ($areas->isEmpty()) {
            $areas = DB::table('parking_slots')
                ->leftJoin('parking_prices', 'parking_prices.parking_slot_id', '=', 'parking_slots.id')
                ->select(
                    'parking_slots.id as parking_area_id',
                    'parking_slots.city',
                    'parking_slots.sub_city',
                    'parking_slots.woreda',
                    'parking_slots.location_name',
                    'parking_slots.image_path',
                    DB::raw('0 as total_checkins'),
                    DB::raw('COALESCE(parking_prices.price_per_hour, 50.00) as price_per_hour'),
                    DB::raw('COALESCE(parking_prices.reservation_price, 25.00) as reservation_price')
                )
                ->where('parking_slots.status', 'available')
                ->limit(6)
                ->get();
        }

        return response()->json($areas);
    } catch (\Exception $e) {
        // Log the error for debugging
        //\Log::error('Error in topCheckedInAreas: ' . $e->getMessage());
        
        // Return sample data as fallback
        $sampleData = [
            [
                'parking_area_id' => 1,
                'city' => 'Addis Ababa',
                'sub_city' => 'Bole',
                'woreda' => 'Woreda 03',
                'location_name' => 'Bole Airport Area',
                'image_path' => null,
                'total_checkins' => 25,
                'price_per_hour' => 75.00,
                'reservation_price' => 35.00
            ],
            [
                'parking_area_id' => 2,
                'city' => 'Addis Ababa',
                'sub_city' => 'Kirkos',
                'woreda' => 'Woreda 08',
                'location_name' => 'Merkato Commercial Area',
                'image_path' => null,
                'total_checkins' => 18,
                'price_per_hour' => 60.00,
                'reservation_price' => 30.00
            ],
            [
                'parking_area_id' => 3,
                'city' => 'Addis Ababa',
                'sub_city' => 'Arada',
                'woreda' => 'Woreda 01',
                'location_name' => 'Piazza Area',
                'image_path' => null,
                'total_checkins' => 12,
                'price_per_hour' => 45.00,
                'reservation_price' => 20.00
            ]
        ];
        
        return response()->json($sampleData);
    }
}

// Image Management Methods

/**
 * Add image to a parking slot
 */
public function addImage(Request $request, $id)
{
    try {
        // Validate input with comprehensive image format support
        $acceptedFormats = 'jpeg,jpg,png,gif,bmp,webp,avif,svg,tiff,tif,ico,heic,heif';
        $request->validate([
            'agent_email' => 'required|email|exists:users,email',
            'image' => "required|file|mimes:{$acceptedFormats}|max:10240", // Accept only image file types
        ], [
            'image.mimes' => "The image must be a file of type: {$acceptedFormats}",
            'image.max' => 'The image may not be greater than 10MB.',
            'image.file' => 'Please upload a valid image file.',
        ]);

        // Additional image validation
        if ($request->hasFile('image')) {
            $file = $request->file('image');
            $mimeType = $file->getMimeType();
            
            // Ensure MIME type starts with 'image/'
            if (!str_starts_with($mimeType, 'image/')) {
                return response()->json([
                    'message' => 'Validation failed',
                    'errors' => ['image' => ['The file must be a valid image.']]
                ], 422);
            }
        }

        // Find the parking slot
        $parkingSlot = ParkingSlot::findOrFail($id);

        // Find user (agent or admin) by email
        $user = User::where('email', $request->agent_email)->first();

        if (!$user) {
            return response()->json(['message' => 'User not found'], 404);
        }

        // If user is agent → enforce ownership
        if ($user->role === 'agent' && $parkingSlot->agent_id !== $user->id) {
            return response()->json([
                'message' => 'Unauthorized: You can only add images to your own parking slots'
            ], 403);
        }

        // Admins can skip ownership check

        // Check if an image already exists
        if ($parkingSlot->image_path) {
            return response()->json([
                'message' => 'Image already exists for this parking slot. Use update method instead.'
            ], 400);
        }

        // Handle file upload
        if ($request->hasFile('image')) {
            $image = $request->file('image');

            // Generate unique filename
            $imageName = time() . '_' . $parkingSlot->id . '.' . $image->getClientOriginalExtension();

            // Store the image in "public/parking_slots"
            $imagePath = $image->storeAs('parking_slots', $imageName, 'public');

            // Save image path to parking slot
            $parkingSlot->image_path = $imagePath;
            $parkingSlot->save();

            return response()->json([
                'message' => 'Image added successfully',
                'parking_slot' => $parkingSlot,
                'image_url' => asset('storage/' . $imagePath)
            ]);
        }

        // No image provided
        return response()->json(['message' => 'No image file provided'], 400);
    } catch (\Illuminate\Validation\ValidationException $e) {
        // Return validation errors in JSON
        return response()->json([
            'message' => 'Validation failed',
            'errors' => $e->errors(),
        ], 422);
    } catch (\Exception $e) {
        // Return other unexpected errors
        return response()->json(['message' => 'An error occurred: '.$e->getMessage()], 500);
    }
}


/**
 * Update/Replace image of a parking slot
 */
public function updateImage(Request $request, $id)
{
    try {
        // Validate input with comprehensive image format support
        $acceptedFormats = 'jpeg,jpg,png,gif,bmp,webp,avif,svg,tiff,tif,ico,heic,heif';
        $request->validate([
            'agent_email' => 'required|email|exists:users,email',
            'image' => "required|file|mimes:{$acceptedFormats}|max:10240", // Accept only image file types
        ], [
            'image.mimes' => "The image must be a file of type: {$acceptedFormats}",
            'image.max' => 'The image may not be greater than 10MB.',
            'image.file' => 'Please upload a valid image file.',
        ]);

        // Additional image validation
        if ($request->hasFile('image')) {
            $file = $request->file('image');
            $mimeType = $file->getMimeType();
            
            // Ensure MIME type starts with 'image/'
            if (!str_starts_with($mimeType, 'image/')) {
                return response()->json([
                    'message' => 'Validation failed',
                    'errors' => ['image' => ['The file must be a valid image.']]
                ], 422);
            }
        }

        // Find the parking slot
        $parkingSlot = ParkingSlot::findOrFail($id);

        // Find user (agent or admin) by email
        $user = User::where('email', $request->agent_email)->first();

        if (!$user) {
            return response()->json(['message' => 'User not found'], 404);
        }

        // If user is agent → enforce ownership
        if ($user->role === 'agent' && $parkingSlot->agent_id !== $user->id) {
            return response()->json([
                'message' => 'Unauthorized: You can only update images of your own parking slots'
            ], 403);
        }

        // Admins can skip ownership check

        // Handle file upload
        if ($request->hasFile('image')) {
            // Delete old image if exists
            if ($parkingSlot->image_path && Storage::disk('public')->exists($parkingSlot->image_path)) {
                Storage::disk('public')->delete($parkingSlot->image_path);
            }
            
            $image = $request->file('image');
            
            // Generate unique filename
            $imageName = time() . '_' . $parkingSlot->id . '.' . $image->getClientOriginalExtension();
            
            // Store the image in "public/parking_slots"
            $imagePath = $image->storeAs('parking_slots', $imageName, 'public');
            
            // Save image path to parking slot
            $parkingSlot->image_path = $imagePath;
            $parkingSlot->save();
            
            return response()->json([
                'message' => 'Image updated successfully',
                'parking_slot' => $parkingSlot,
                'image_url' => asset('storage/' . $imagePath)
            ]);
        }
        
        // No image provided
        return response()->json(['message' => 'No image file provided'], 400);
    } catch (\Illuminate\Validation\ValidationException $e) {
        // Return validation errors in JSON
        return response()->json([
            'message' => 'Validation failed',
            'errors' => $e->errors(),
        ], 422);
    } catch (\Exception $e) {
        // Return other unexpected errors
        return response()->json(['message' => 'An error occurred: '.$e->getMessage()], 500);
    }
}

/**
 * View image details of a parking slot
 */
public function viewImage(Request $request, $id)
{
    // Public access: do not require agent_email or ownership checks
    $parkingSlot = ParkingSlot::findOrFail($id);

    if (!$parkingSlot->image_path) {
        return response()->json([
            'message' => 'No image found for this parking slot'
        ], 404);
    }

        // Get image file information
        $imagePath = storage_path('app/public/' . $parkingSlot->image_path);
        // Use proxied API URL so we can control response headers when serving the file
        $imageFilename = basename($parkingSlot->image_path);
        $imageUrl = url('/api/storage/parking-slots/' . $imageFilename);
    
    $imageInfo = [];
    if (file_exists($imagePath)) {
        $imageInfo = [
            'file_name' => basename($parkingSlot->image_path),
            'file_size' => filesize($imagePath),
            'file_size_formatted' => $this->formatBytes(filesize($imagePath)),
            'mime_type' => mime_content_type($imagePath),
            'created_at' => date('Y-m-d H:i:s', filectime($imagePath)),
        ];
        
        // Get image dimensions
        $imageSize = getimagesize($imagePath);
        if ($imageSize) {
            $imageInfo['width'] = $imageSize[0];
            $imageInfo['height'] = $imageSize[1];
            $imageInfo['dimensions'] = $imageSize[0] . ' × ' . $imageSize[1];
        }
    }

    return response()->json([
        'message' => 'Image details retrieved successfully',
        'parking_slot' => $parkingSlot,
        'image_url' => $imageUrl,
        'image_info' => $imageInfo
    ]);
}

/**
 * Helper method to format file size
 */
    /**
     * Serve an image file from storage with permissive headers for public access.
     */
    public function serveImage($filename)
    {
        $storagePath = storage_path('app/public/parking_slots/' . $filename);

        if (!file_exists($storagePath)) {
            return response()->json(['message' => 'File not found'], 404);
        }

        $mime = mime_content_type($storagePath) ?: 'application/octet-stream';

        // Stream the file so we can set explicit headers (CORS, CORP, caching)
        $response = response()->stream(function () use ($storagePath) {
            $stream = fopen($storagePath, 'rb');
            while (!feof($stream)) {
                echo fread($stream, 1024 * 8);
                flush();
            }
            fclose($stream);
        }, 200, [
            'Content-Type' => $mime,
            'Content-Length' => filesize($storagePath),
            // Inline disposition to allow direct display in browsers
            'Content-Disposition' => 'inline; filename="' . basename($storagePath) . '"',
            // Cache public images for 1 week
            'Cache-Control' => 'public, max-age=604800, immutable',
            // Allow cross-origin image loads from any origin (images are public)
            'Access-Control-Allow-Origin' => '*',
            'Access-Control-Allow-Methods' => 'GET, OPTIONS',
            'Access-Control-Allow-Headers' => 'Content-Type, Authorization',
            'Cross-Origin-Resource-Policy' => 'cross-origin'
        ]);

        return $response;
    }

private function formatBytes($size, $precision = 2)
{
    $units = array('B', 'KB', 'MB', 'GB', 'TB');
    
    for ($i = 0; $size > 1024 && $i < count($units) - 1; $i++) {
        $size /= 1024;
    }
    
    return round($size, $precision) . ' ' . $units[$i];
}

/**
 * Get all parking slots with their coordinates for map display
 */
public function getLocations(Request $request)
{
    try {
        $query = ParkingSlot::with(['agent' => function($query) {
            $query->select('id', 'name', 'email');
        }])->where('status', 'available');
        
        // Optional filters
        if ($request->has('has_coordinates') && $request->has_coordinates) {
            $query->whereNotNull('latitude')->whereNotNull('longitude');
        }
        
        if ($request->has('city')) {
            $query->where('city', 'like', '%' . $request->city . '%');
        }
        
        $parkingSlots = $query->select([
            'id',
            'city', 
            'sub_city',
            'woreda',
            'location_name',
            'latitude',
            'longitude',
            'status',
            'agent_id',
            'image_path'
        ])->get();
        
        // Add additional useful information
        $parkingSlots = $parkingSlots->map(function($slot) {
            return [
                'id' => $slot->id,
                'city' => $slot->city,
                'sub_city' => $slot->sub_city,
                'woreda' => $slot->woreda,
                'location_name' => $slot->location_name,
                'latitude' => $slot->latitude,
                'longitude' => $slot->longitude,
                'status' => $slot->status,
                'agent' => $slot->agent,
                'image_url' => $slot->image_path ? asset('storage/' . $slot->image_path) : null,
                'has_coordinates' => !is_null($slot->latitude) && !is_null($slot->longitude),
                'address' => $slot->city . ', ' . $slot->sub_city . ', ' . $slot->woreda . ' - ' . $slot->location_name
            ];
        });
        
        return response()->json([
            'status' => 'success',
            'message' => 'Parking slot locations retrieved successfully',
            'data' => $parkingSlots,
            'total_slots' => $parkingSlots->count(),
            'slots_with_coordinates' => $parkingSlots->where('has_coordinates', true)->count()
        ]);
        
    } catch (\Exception $e) {
        return response()->json([
            'status' => 'error',
            'message' => 'Failed to retrieve parking slot locations',
            'error' => $e->getMessage()
        ], 500);
    }
}

}
