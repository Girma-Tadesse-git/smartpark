<?php

namespace Database\Seeders;

use App\Models\User;
use App\Models\Car;
use App\Models\Customer;
use App\Models\ParkingSlot;
use App\Models\Slot;
use App\Models\CheckIn;
use App\Models\Reservation;
use App\Models\Payment;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Carbon\Carbon;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        // 1. Create Users
        $admin = User::create([
            'name' => 'Admin User',
            'email' => 'admin@example.com',
            'password' => Hash::make('password'),
            'role' => 'admin',
            'phone' => '+251911000000',
            'status' => 'active',
            'user_code' => 'AD-' . date('y') . '-' . date('d') . '-0001',
        ]);

        $agents = [];
        for ($i = 1; $i <= 3; $i++) {
            $agents[] = User::create([
                'name' => "Agent $i",
                'email' => "agent$i@example.com",
                'password' => Hash::make('password'),
                'role' => 'agent',
                'phone' => "+25191100000$i",
                'status' => 'active',
                'user_code' => 'AG-' . date('y') . '-' . date('d') . '-000' . $i,
            ]);
        }
        
        // 2. Create Parking Areas (ParkingSlots)
        $locations = [
            ['city' => 'Addis Ababa', 'sub_city' => 'Bole', 'woreda' => '03', 'name' => 'Bole Airport'],
            ['city' => 'Addis Ababa', 'sub_city' => 'Kirkos', 'woreda' => '01', 'name' => 'Meskel Square'],
            ['city' => 'Addis Ababa', 'sub_city' => 'Yeka', 'woreda' => '08', 'name' => 'Century Mall'],
        ];

        $parkingSlots = [];
        foreach ($locations as $index => $loc) {
            $parkingSlots[] = ParkingSlot::create([
                'city' => $loc['city'],
                'sub_city' => $loc['sub_city'],
                'woreda' => $loc['woreda'],
                'location_name' => $loc['name'],
                'agent_id' => $agents[$index]->id ?? null,
                'status' => 'available',
            ]);
        }

        // 3. Create Slots for each Parking Area
        foreach ($parkingSlots as $idx => $ps) {
            for ($j = 1; $j <= 15; $j++) {
                Slot::create([
                    'slot_number' => $types = ['A', 'B', 'C'][$idx] . '-' . str_pad($j, 2, '0', STR_PAD_LEFT),
                    'parking_slot_id' => $ps->id,
                    'agent_id' => $ps->agent_id,
                    'status' => 'free', // Will be updated if occupied
                ]);
            }
        }

        // 4. Create Customers & Cars
        $customers = [];
        for ($k = 1; $k <= 10; $k++) {
            $plate = 'A' . rand(10000, 99999) . ['AA', 'OR', 'AM'][rand(0, 2)];
            
            $car = Car::create([
                'plate_number' => $plate,
                'make' => ['Toyota', 'Honda', 'Hyundai', 'Ford'][rand(0, 3)],
                'model' => ['Corolla', 'Civic', 'Elantra', 'Focus'][rand(0, 3)],
                'color' => ['White', 'Black', 'Silver', 'Blue'][rand(0, 3)],
                'unique_number' => Str::upper(Str::random(10)),
            ]);

            $customers[] = Customer::create([
                'plate_number' => $car->plate_number,
                'full_name' => "Customer $k",
                'email' => "customer$k@example.com",
                'phone' => "+2519220000$k",
                'address' => 'Addis Ababa',
                'password' => Hash::make('password'),
            ]);
        }

        // 5. Create History (CheckIns, Reservations, Payments)
        $allSlots = Slot::all();
        $faker = \Faker\Factory::create();

        // Active Check-ins (Occupied slots)
        for ($m = 0; $m < 5; $m++) {
            if ($allSlots[$m]) {
                $slot = $allSlots[$m];
                $customer = $customers[$m];
                
                // Update slot status
                $slot->update(['status' => 'occupied']);

                CheckIn::create([
                    'car_id' => $customer->plate_number,
                    'slot_id' => $slot->id,
                    'check_in_time' => Carbon::now()->subHours(rand(1, 4)),
                    'has_check_in' => true,
                ]);
            }
        }

        // Completed Check-ins
        for ($n = 5; $n < 10; $n++) {
             $customer = $customers[$n];
             $slot = $allSlots->random(); // Reusing slots for history

             $inTime = Carbon::now()->subDays(rand(1, 5))->subHours(rand(2, 5));
             $outTime = (clone $inTime)->addHours(rand(1, 3));

             CheckIn::create([
                'car_id' => $customer->plate_number,
                'slot_id' => $slot->id,
                'check_in_time' => $inTime,
                'check_out_time' => $outTime,
                'has_check_in' => false,
             ]);

             // Add payment for completed check-in
             Payment::create([
                 'parking_slot_id' => $slot->parking_slot_id,
                 'plate_number' => $customer->plate_number,
                 'amount' => rand(50, 200),
                 'payment_reason' => 'check_in',
                 'paid_at' => $outTime,
             ]);
        }

        // Reservations
        for ($p = 0; $p < 5; $p++) {
            $customer = $customers[$p];
            $slot = $allSlots->random();

            Reservation::create([
                'plate_number' => $customer->plate_number,
                'slot_id' => $slot->id,
                'status' => 'active',
                'reserved_at' => Carbon::now()->addHours(rand(1, 24)),
                'expires_at' => Carbon::now()->addHours(rand(25, 48)),
            ]);
        }
    }
}
