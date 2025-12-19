<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class UserController extends Controller
{  public function countAgents()
    {
        $users = User::where('role', 'agent')->get();
        return response()->json([
            'count' => $users->count(),
            'users' => $users
        ]);
    }
    
    public function countAllusers()
    {
        $users = User::all();
        return response()->json([
            'count' => $users->count(),
            'users' => $users
        ]);
    }
    public function countActiveusers()
    {
        $users = User::where('status', 'active')->get();
        return response()->json([
            'count' => $users->count(),
            'users' => $users
        ]);
    }
    //get all users
    public function index()
    {
        $users = User::all();
        return response()->json($users);
    }
    
   
//create a new user




public function store(Request $request)
{
    $validated = $request->validate([
        'name' => 'required|string|max:255',
        'email' => 'required|string|email|max:255|unique:users',
        'password' => 'required|string|min:8',
        'role' => 'required|in:admin,agent',
        'phone' => 'required|string|max:15',
        'status' => 'required|in:active,inactive',
    ]);

    $validated['password'] = Hash::make($validated['password']);

    $rolePrefix = $validated['role'] === 'admin' ? 'AD' : 'AG';
    $year = date('y');
    $day = date('d');

    do {
        $uniqueNumber = str_pad(mt_rand(0, 9999), 4, '0', STR_PAD_LEFT);//// or Str::upper(Str::random(6));If you want a 6-character random string (letters/numbers)
        $userCode = "{$rolePrefix}-{$year}-{$day}-{$uniqueNumber}";
    } while (User::where('user_code', $userCode)->exists());

    $validated['user_code'] = $userCode;

    $user = User::create($validated);

    return response()->json([
        'user' => $user,
        'message' => 'User registered successfully',
    ], 201);
}


// get a single user
    public function show(Request $request)
    {
        $user = User::where('email', $request->email)->first();
        if ($user) {
            return response()->json($user);
        } else {
            return response()->json([
                'message' => 'User not found',
                'status' => 'error'
            ], 404);
        }
    }
   //update user 
     
   public function update(Request $request)
   {
       try {
           // Log the incoming request for debugging
           \Log::info('User update request received', [
               'request_data' => $request->all(),
               'email' => $request->email
           ]);
           
           // Find user by email first
           $email = $request->email;
           $user = User::where('email', $email)->first();
   
           if (!$user) {
               \Log::warning('User not found for update', ['email' => $email]);
               return response()->json([
                   'message' => 'User not found',
                   'status' => 'error'
               ], 404);
           }
           
           \Log::info('User found for update', ['user_id' => $user->id, 'user_email' => $user->email]);
   
           // Validate input
           $validated = $request->validate([
               'name' => 'sometimes|string|max:255',
               'email' => 'sometimes|string|email|max:255|unique:users,email,' . $user->id,
               'password' => 'sometimes|string|min:8',
               'role' => 'sometimes|in:admin,agent',
               'phone' => 'sometimes|string|max:15',
               'status' => 'sometimes|in:active,inactive',
           ]);
   
           // Hash password if present
           if (isset($validated['password'])) {
               $validated['password'] = Hash::make($validated['password']);
           }
   
           // Update user
           $user->update($validated);
           
           // Refresh the user model to get updated data
           $user->refresh();
           
           \Log::info('User updated successfully', [
               'user_id' => $user->id,
               'updated_fields' => array_keys($validated)
           ]);
   
           return response()->json([
               'user' => $user,
               'message' => 'User updated successfully',
               'status' => 'success'
           ], 200);
   
       } catch (\Illuminate\Validation\ValidationException $e) {
           \Log::error('Validation error during user update', [
               'errors' => $e->errors(),
               'email' => $request->email
           ]);
           return response()->json([
               'message' => 'Validation failed',
               'errors' => $e->errors(),
               'status' => 'error'
           ], 422);
       } catch (\Exception $e) {
           \Log::error('Error updating user', [
               'error' => $e->getMessage(),
               'trace' => $e->getTraceAsString(),
               'email' => $request->email
           ]);
           return response()->json([
               'message' => 'Error updating user: ' . $e->getMessage(),
               'status' => 'error'
           ], 500);
       }
   }






   //search agents via name, email, user_code
   public function searchAgents(Request $request)
{/**This looks for an input field named q in the request (e.g., /search-agents?q=john).
If no q is given, it defaults to an empty string (''). */
    $searchTerm = $request->input('query', '');
    
    $agents = User::where('role', 'agent')
        ->where('status', 'active') // Only show active agents
   // use (...) makes these outside variables available inside this function
        ->where(function($query) use ($searchTerm) {
            /*WHERE role = 'agent'
            AND status = 'active'
            AND (
                name LIKE '%search%'
                OR email LIKE '%search%'
                OR user_code LIKE '%search%'
              )*/
            $query->where('name', 'like', "%{$searchTerm}%")
                  ->orWhere('email', 'like', "%{$searchTerm}%")
                  ->orWhere('user_code', 'like', "%{$searchTerm}%");
        })
        //select only id, name, email, user_code
        ->select('id', 'name', 'email', 'user_code')
        //limit to 10 results
        ->limit(10)
        // RETURN COLLECTIONOF RESULT OF THE QUERY [
        // User(id=1, name='John Doe', email='john@example.com', user_code='AG123'),
        // User(id=2, name='Jane Smith', email='jane@example.com', user_code='AG456'),
        // ]
        ->get()
         // ITERATE OVER THE COLLECTION AND RETURN AN ARRAY OF OBJECTS
         /*[
            {
                'id' => 1,
                'value' => 'john@example.com',
                'label' => 'John Doe (AG123) <john@example.com>'
            },
            {
                'id' => 2,
                'value' => 'jane@example.com',
                'label' => 'Jane Smith (AG456) <jane@example.com>'
            }
        ]
*/        
        ->map(function($user) {
            return [
                'id' => $user->id,
                'value' => $user->email,
                'label' => "{$user->name} ({$user->user_code}) ({$user->email})"
            ];
        });
        
    return response()->json($agents);
}



























// // update a user
// public function update(Request $request, $id = null)
// {
//     try {
//         // Find the user by ID if provided, otherwise by email
//         $user = null;

//         if ($id !== null) {
//             $user = User::findOrFail($id);
//         } elseif ($request->has('email')) {
//             $user = User::where('email', $request->email)->first();

//             if (!$user) {
//                 return response()->json([
//                     'message' => 'User not found by email',
//                     'status' => 'error'
//                 ], 404);
//             }
//         } else {
//             return response()->json([
//                 'message' => 'No ID or email provided to identify user',
//                 'status' => 'error'
//             ], 400);
//         }

//         // Handle GET request: return user data only
//         if ($request->isMethod('get')) {
//             return response()->json([
//                 'user' => $user,
//                 'message' => 'User found successfully'
//             ]);
//         }

//         // Handle update for PUT or POST
//         $validated = $request->validate([
//             'name' => 'sometimes|string|max:255',
//             'email' => 'sometimes|string|email|max:255|unique:users,email,' . $user->id,
//             'password' => 'sometimes|string|min:8',
//             'role' => 'sometimes|in:admin,agent',
//             'phone' => 'sometimes|string|max:15',
//             'status' => 'sometimes|in:active,inactive',
//         ]);

//         if (isset($validated['password'])) {
//             $validated['password'] = Hash::make($validated['password']);
//         }

//         $user->update($validated);

//         return response()->json([
//             'user' => $user,
//             'message' => 'User updated successfully',
//             'status' => 'success'
//         ], 200);

//     } catch (\Exception $e) {
//         return response()->json([
//             'message' => 'Error updating user: ' . $e->getMessage(),
//             'status' => 'error'
//         ], 500);
//     }
// }

    //search users by name using a query string.
    /*User::where('name', 'like', "%$name%")->get();
Performs a SQL LIKE query.
%$name% means:
Match any name that contains the substring $name.
So "Ali", "Khalid", "Saliha" would all match "ali".
- return response()->json($users);
Returns all matched users as JSON */
    public function search(Request $request)
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
        ]);

        $users = User::where('name', 'like', '%' . $validated['name'] . '%')->get();

        return response()->json($users);
    }
}