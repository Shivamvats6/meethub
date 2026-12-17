<?php

namespace App\Support;

/** Invoice totals, computed in whole cents so rounding is predictable. Pure PHP, no framework. */
class InvoiceMath
{
    /**
     * @param  array<int, array{description?:string,qty?:mixed,price?:mixed}>  $items
     * @return array{items: array<int, array{description:string,qty:float,price:float,amount:float}>, subtotal:float, discount:float, taxable:float, tax:float, total:float}
     */
    public static function totals(array $items, float $taxPercent, float $discount): array
    {
        $clean = [];
        $subtotalC = 0;

        foreach ($items as $it) {
            $desc = trim((string) ($it['description'] ?? ''));
            $qty = max(0.0, (float) ($it['qty'] ?? 0));
            $priceC = (int) round(max(0.0, (float) ($it['price'] ?? 0)) * 100);

            if ($desc === '' && $qty == 0.0 && $priceC === 0) {
                continue;
            }

            $lineC = (int) round($qty * $priceC);
            $subtotalC += $lineC;
            $clean[] = ['description' => $desc, 'qty' => $qty, 'price' => $priceC / 100.0, 'amount' => $lineC / 100.0];
        }

        $discountC = min($subtotalC, (int) round(max(0.0, $discount) * 100));
        $taxableC = $subtotalC - $discountC;
        $taxC = (int) round($taxableC * max(0.0, min(100.0, $taxPercent)) / 100);

        return [
            'items' => $clean,
            'subtotal' => (float) ($subtotalC / 100),
            'discount' => (float) ($discountC / 100),
            'taxable' => (float) ($taxableC / 100),
            'tax' => (float) ($taxC / 100),
            'total' => (float) (($taxableC + $taxC) / 100),
        ];
    }

    /** "INV-0007" from a prefix and a counter. */
    public static function number(string $prefix, int $n): string
    {
        return $prefix.str_pad((string) $n, 4, '0', STR_PAD_LEFT);
    }
}
