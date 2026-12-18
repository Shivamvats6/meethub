<?php

namespace App\Http\Controllers\Super;

use App\Http\Controllers\Controller;
use App\Models\SiteLead;
use App\Support\Site;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Super admin -> Website: edit the public site's content, upload images, read enquiries. */
class SiteAdminController extends Controller
{
    public function show(): JsonResponse
    {
        return response()->json([
            'content' => Site::content(),
            'icons' => Site::ICONS,
            'unread' => SiteLead::whereNull('read_at')->count(),
            'image_base' => rtrim(asset('/'), '/').'/',
        ]);
    }

    public function update(Request $request): JsonResponse
    {
        $request->validate(['content' => 'required|array']);
        Site::save(Site::sanitize($request->input('content')));

        return $this->show();
    }

    public function reset(): JsonResponse
    {
        Site::reset();

        return $this->show();
    }

    /** Stores an image and returns its path; the editor then puts that path into the content. */
    public function image(Request $request): JsonResponse
    {
        $request->validate(['image' => 'required|image|mimes:png,jpg,jpeg,webp|max:4096']);

        $dir = public_path('uploads/_platform/site');
        if (! is_dir($dir)) {
            mkdir($dir, 0775, true);
        }
        $file = $request->file('image');
        $ext = strtolower($file->guessExtension() ?: 'jpg');
        $name = 'img-'.bin2hex(random_bytes(6)).'.'.$ext;
        $file->move($dir, $name);

        return response()->json(['path' => 'uploads/_platform/site/'.$name, 'url' => asset('uploads/_platform/site/'.$name)]);
    }

    public function leads(): JsonResponse
    {
        return response()->json(['leads' => SiteLead::latest()->limit(200)->get(), 'unread' => SiteLead::whereNull('read_at')->count()]);
    }

    public function markRead(SiteLead $lead): JsonResponse
    {
        $lead->update(['read_at' => $lead->read_at ?? now()]);

        return response()->json(['ok' => true]);
    }

    public function destroyLead(SiteLead $lead): JsonResponse
    {
        $lead->delete();

        return response()->json(['ok' => true]);
    }
}
