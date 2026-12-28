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

    /**
     * GST invoice totals. Each line has its own rate; the discount is shared across lines in proportion
     * to their value (in cents, remainder on the last line) so the tax adds up exactly.
     *
     * @param  array<int, array<string, mixed>>  $items  description, hsn, qty, price, gst_rate
     * @param  string  $mode  'cgst_sgst' (same state), 'igst' (other state) or 'gst' (state unknown)
     * @return array<string, mixed>
     */
    public static function totalsGst(array $items, float $discount, string $mode): array
    {
        $clean = [];
        $subtotalC = 0;

        foreach ($items as $it) {
            $desc = trim((string) ($it['description'] ?? ''));
            $qty = max(0.0, (float) ($it['qty'] ?? 0));
            $priceC = (int) round(max(0.0, (float) ($it['price'] ?? 0)) * 100);
            $hsn = preg_replace('/[^0-9A-Za-z]/', '', (string) ($it['hsn'] ?? ''));

            if ($desc === '' && $qty == 0.0 && $priceC === 0) {
                continue;
            }

            $lineC = (int) round($qty * $priceC);
            $subtotalC += $lineC;
            $clean[] = [
                'description' => $desc, 'hsn' => substr((string) $hsn, 0, 8), 'qty' => $qty, 'price' => $priceC / 100.0, 'amount' => $lineC / 100.0,
                'gst_rate' => max(0.0, min(100.0, (float) ($it['gst_rate'] ?? 0))), '_c' => $lineC,
            ];
        }

        $discountC = min($subtotalC, (int) round(max(0.0, $discount) * 100));
        $left = $discountC;
        $taxC = 0;
        $breakup = [];
        $last = count($clean) - 1;

        foreach ($clean as $k => &$row) {
            $share = $k === $last ? $left : ($subtotalC > 0 ? (int) round($discountC * $row['_c'] / $subtotalC) : 0);
            $share = min($share, $row['_c'], $left);
            $left -= $share;
            $taxable = $row['_c'] - $share;
            $tax = (int) round($taxable * $row['gst_rate'] / 100);
            $taxC += $tax;
            $key = (string) $row['gst_rate'];
            $b = &$breakup[$key];
            $b ??= ['rate' => $row['gst_rate'], 'taxable_c' => 0, 'tax_c' => 0];
            $b['taxable_c'] += $taxable;
            $b['tax_c'] += $tax;
            unset($b, $row['_c']);
        }
        unset($row);

        $rows = [];
        foreach ($breakup as $b) {
            $rows[] = ['rate' => $b['rate'], 'taxable' => $b['taxable_c'] / 100, 'tax' => $b['tax_c'] / 100];
        }
        usort($rows, fn ($a, $b) => $a['rate'] <=> $b['rate']);

        $cgst = $mode === 'cgst_sgst' ? intdiv($taxC, 2) : 0;
        $sgst = $mode === 'cgst_sgst' ? $taxC - $cgst : 0;
        $igst = $mode === 'igst' ? $taxC : 0;
        $taxableC = $subtotalC - $discountC;

        return [
            'items' => $clean, 'subtotal' => $subtotalC / 100, 'discount' => $discountC / 100, 'taxable' => $taxableC / 100,
            'tax' => $taxC / 100, 'total' => ($taxableC + $taxC) / 100,
            'gst' => ['enabled' => true, 'mode' => $mode, 'breakup' => $rows, 'cgst' => $cgst / 100, 'sgst' => $sgst / 100, 'igst' => $igst / 100],
        ];
    }

    /** Indian states and union territories by GST state code. @return array<string, string> */
    public const STATES = [
        '01' => 'Jammu & Kashmir', '02' => 'Himachal Pradesh', '03' => 'Punjab', '04' => 'Chandigarh', '05' => 'Uttarakhand', '06' => 'Haryana',
        '07' => 'Delhi', '08' => 'Rajasthan', '09' => 'Uttar Pradesh', '10' => 'Bihar', '11' => 'Sikkim', '12' => 'Arunachal Pradesh',
        '13' => 'Nagaland', '14' => 'Manipur', '15' => 'Mizoram', '16' => 'Tripura', '17' => 'Meghalaya', '18' => 'Assam', '19' => 'West Bengal',
        '20' => 'Jharkhand', '21' => 'Odisha', '22' => 'Chhattisgarh', '23' => 'Madhya Pradesh', '24' => 'Gujarat', '26' => 'Dadra & Nagar Haveli and Daman & Diu',
        '27' => 'Maharashtra', '29' => 'Karnataka', '30' => 'Goa', '31' => 'Lakshadweep', '32' => 'Kerala', '33' => 'Tamil Nadu', '34' => 'Puducherry',
        '35' => 'Andaman & Nicobar Islands', '36' => 'Telangana', '37' => 'Andhra Pradesh', '38' => 'Ladakh',
    ];

    /** "INV-0007" from a prefix and a counter. */
    public static function number(string $prefix, int $n): string
    {
        return $prefix.str_pad((string) $n, 4, '0', STR_PAD_LEFT);
    }
}
