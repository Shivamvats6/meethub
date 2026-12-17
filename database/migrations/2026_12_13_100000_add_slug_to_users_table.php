<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('slug')->nullable()->unique()->after('name');
        });

        // Give existing users (e.g. the admin created by the installer) a booking-page slug.
        $taken = [];
        foreach (DB::table('users')->orderBy('id')->get() as $user) {
            $base = Str::slug($user->name) ?: 'user';
            $slug = $base;
            $i = 2;
            while (in_array($slug, $taken, true)) {
                $slug = $base.'-'.$i++;
            }
            $taken[] = $slug;
            DB::table('users')->where('id', $user->id)->update(['slug' => $slug]);
        }
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropUnique(['slug']);
            $table->dropColumn('slug');
        });
    }
};
