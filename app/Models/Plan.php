<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Plan extends Model
{
    protected $connection = 'central';

    protected $fillable = [
        'name', 'slug', 'description', 'currency', 'price_monthly', 'price_yearly', 'price_lifetime',
        'max_users', 'max_event_types', 'features', 'is_active', 'is_popular', 'sort',
    ];

    protected function casts(): array
    {
        return ['is_active' => 'boolean', 'is_popular' => 'boolean'];
    }

    public function priceFor(string $period): ?float
    {
        $v = $this->{'price_'.$period} ?? null;

        return $v === null ? null : (float) $v;
    }

    /** Public shape (also used by the signup page and the workspace Billing screen). */
    public function present(): array
    {
        return [
            'id' => $this->id, 'name' => $this->name, 'slug' => $this->slug, 'description' => $this->description,
            'currency' => $this->currency,
            'prices' => ['monthly' => $this->priceFor('monthly'), 'yearly' => $this->priceFor('yearly'), 'lifetime' => $this->priceFor('lifetime')],
            'max_users' => $this->max_users, 'max_event_types' => $this->max_event_types,
            'features' => array_values(array_filter(array_map('trim', preg_split('/\R/', (string) $this->features) ?: []))),
            'is_popular' => $this->is_popular,
        ];
    }
}
