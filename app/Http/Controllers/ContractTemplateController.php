<?php

namespace App\Http\Controllers;

use App\Models\ContractTemplate;
use App\Support\ContractMerge;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ContractTemplateController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(['templates' => ContractTemplate::orderBy('name')->get(), 'merge_tags' => ContractMerge::TAGS]);
    }

    public function store(Request $request): JsonResponse
    {
        return response()->json(['template' => ContractTemplate::create($this->validated($request))], 201);
    }

    public function update(Request $request, ContractTemplate $template): JsonResponse
    {
        $template->update($this->validated($request));

        return response()->json(['template' => $template]);
    }

    public function destroy(ContractTemplate $template): JsonResponse
    {
        $template->delete();

        return response()->json(['ok' => true]);
    }

    /** @return array<string, mixed> */
    private function validated(Request $request): array
    {
        return $request->validate(['name' => 'required|string|max:150', 'body' => 'required|string|max:60000']);
    }
}
