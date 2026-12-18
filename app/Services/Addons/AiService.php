<?php

namespace App\Services\Addons;

use App\Support\Addons;
use Illuminate\Support\Facades\Http;

/** Talks to Anthropic, Google Gemini or any OpenAI-compatible API using the key an admin saved under Add-ons. */
class AiService
{
    /**
     * @param  array<int, array{role:string,content:string}>  $messages
     */
    public function complete(string $system, array $messages, int $maxTokens = 1200): string
    {
        $provider = Addons::get('ai', 'provider', 'anthropic');
        $key = Addons::get('ai', 'api_key');

        if ($key === null) {
            throw new \RuntimeException('The AI add-on has no API key yet.');
        }

        if ($provider === 'anthropic') {
            $res = Http::withHeaders(['x-api-key' => $key, 'anthropic-version' => '2023-06-01'])
                ->acceptJson()->timeout(60)
                ->post('https://api.anthropic.com/v1/messages', [
                    'model' => Addons::get('ai', 'model', 'claude-sonnet-4-5'),
                    'max_tokens' => $maxTokens,
                    'system' => $system,
                    'messages' => $messages,
                ]);

            if (! $res->successful()) {
                throw new \RuntimeException($res->json('error.message') ?: 'The AI service returned an error ('.$res->status().').');
            }

            return trim(collect($res->json('content', []))->where('type', 'text')->pluck('text')->implode(''));
        }

        if ($provider === 'gemini') {
            $model = Addons::get('ai', 'model', 'gemini-2.5-flash');
            $res = Http::withHeaders(['x-goog-api-key' => $key])
                ->acceptJson()->timeout(60)
                ->post('https://generativelanguage.googleapis.com/v1beta/models/'.rawurlencode($model).':generateContent', [
                    'systemInstruction' => ['parts' => [['text' => $system]]],
                    'contents' => collect($messages)->map(fn ($m) => [
                        'role' => $m['role'] === 'assistant' ? 'model' : 'user',
                        'parts' => [['text' => $m['content']]],
                    ])->values()->all(),
                    'generationConfig' => ['maxOutputTokens' => $maxTokens],
                ]);

            if (! $res->successful()) {
                throw new \RuntimeException($res->json('error.message') ?: 'The AI service returned an error ('.$res->status().').');
            }

            return trim(collect($res->json('candidates.0.content.parts', []))->pluck('text')->implode(''));
        }

        $base = rtrim(Addons::get('ai', 'base_url', 'https://api.openai.com/v1'), '/');
        $res = Http::withToken($key)->acceptJson()->timeout(60)->post($base.'/chat/completions', [
            'model' => Addons::get('ai', 'model', 'gpt-4o-mini'),
            'messages' => array_merge([['role' => 'system', 'content' => $system]], $messages),
        ]);

        if (! $res->successful()) {
            throw new \RuntimeException($res->json('error.message') ?: 'The AI service returned an error ('.$res->status().').');
        }

        return trim((string) $res->json('choices.0.message.content', ''));
    }
}
