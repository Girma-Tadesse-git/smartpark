<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
{
    Schema::table('users', function (Blueprint $table) {
        // Add column nullable, NOT unique
        $table->string('user_code')->nullable()->after('id');
    });

    // Fill existing users with user_code
    $users = DB::table('users')->get();

    foreach ($users as $user) {
        $rolePrefix = $user->role === 'admin' ? 'AD' : 'AG';
        $year = date('y');
        $day = date('d');
        $uniqueNumber = str_pad(mt_rand(0, 9999), 4, '0', STR_PAD_LEFT);

        DB::table('users')
            ->where('id', $user->id)
            ->update([
                'user_code' => "{$rolePrefix}-{$year}-{$day}-{$uniqueNumber}"
            ]);
    }
}

public function down(): void
{
    Schema::table('users', function (Blueprint $table) {
        $table->dropColumn('user_code');
    });
}

};
//php artisan migrate:rollback --step=1 the --step=1 is to rollback the last migration 1 specify the number of migrations to rollback
/**Common useful date() e.g)date(y)format characters:
Format	Description	          Example
Y	Full year (4 digits)	    2025
y	Year (2 digits)	             25
m	Month with leading zero	     08
n	Month without leading zero	 8
d	Day of the month (01-31)	 11
j	Day without leading zero     11
H	24-hour format (00-23)	     15
h	12-hour format (01-12)	     03
i	Minutes with leading zero	 05
s	Seconds with leading zero	 09
a	am or pm	 pm

 */
/**What is doctrine/dbal and why install it?
When you want to modify existing columns in your database using Laravel migrations — for example, to change a column from nullable to non-nullable (->nullable(false)->change()), or change its type —

Laravel uses a package called doctrine/dbal behind the scenes to understand the current database schema and generate the correct SQL to alter the column.

Why do you need it?
Without doctrine/dbal, Laravel migrations cannot change columns after they are created (like making a nullable column non-nullable).

So, when you call $table->string('user_code')->nullable(false)->change(); in a migration, Laravel will throw an error unless doctrine/dbal is installed.

How to install it?
Run this composer command in your project root:

"composer require doctrine/dbal"
It installs the necessary library so Laravel can inspect and modify columns in your database.

 */