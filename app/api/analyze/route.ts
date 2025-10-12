// Use standard Web APIs to avoid Node/Next type dependencies

export const runtime = 'nodejs';
export const revalidate = 0;

type TestLevel = {
  name: string;
  value: string;
  reference_range?: string | null;
  what_it_is: string;
  your_level_means: string;
  why_it_matters: string;
  possible_causes?: string | null;
};

type AnalysisData = {
  type: string;
  levels: TestLevel[];
  concerns: string[];
  summary?: string;
  audioUrl?: string;
};

function generateTwoDigitId(): string {
  return String(Math.floor(Math.random() * 90) + 10); // 10..99
}

function arrayBufferToBase64(ab: ArrayBuffer): string {
  const bytes = new Uint8Array(ab);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

// Type guard to check if FormDataEntryValue is a File
function isFile(value: FormDataEntryValue | null): value is File {
  return value instanceof File;
}

async function fileToDataUrl(file: File): Promise<string> {
  const arrayBuffer = await file.arrayBuffer();
  const base64 = arrayBufferToBase64(arrayBuffer);
  const mime = file.type || 'image/png';
  return `data:${mime};base64,${base64}`;
}

const SIMPLE_MEDICAL_PROMPT = `You are a medical report analyzer that helps patients understand their test results in simple language.

Return STRICT JSON with keys: type (string), levels (array of {name, value, reference_range, what_it_is, your_level_means, why_it_matters, possible_causes}), concerns (array of strings), summary (string - 2-3 line summary of the overall report).
No extra text. If unknown, use null or empty arrays.
`;

export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const file = form.get('image');

    if (!file || !isFile(file)) {
      return new Response(
        JSON.stringify({ success: false, error: 'No image file provided', message: 'Upload a PNG with key "image"' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const filename = file.name || 'upload.png';
    const lower = filename.toLowerCase();
    if (!lower.endsWith('.png')) {
      return new Response(
        JSON.stringify({ success: false, error: 'Invalid file format', message: 'Only .png is accepted' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const imageDataUri = await fileToDataUrl(file);

    const apiKey = (globalThis as any).process?.env?.OPENAI_API_KEY as string | undefined;
    if (!apiKey) {
      return new Response(
        JSON.stringify({ success: false, error: 'Server misconfigured', message: 'OPENAI_API_KEY not set' }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Call OpenAI Chat Completions to get structured JSON back
    const chatBody = {
      model: 'gpt-4o-2024-08-06',
      temperature: 0.3,
      messages: [
        { role: 'system', content: SIMPLE_MEDICAL_PROMPT },
        {
          role: 'user',
          content: [
            { type: 'text', text: 'Analyze this medical report and return strict JSON.' },
            { type: 'image_url', image_url: { url: imageDataUri } },
          ],
        },
      ],
      response_format: {
        type: 'json_schema',
        json_schema: {
          name: 'medical_report_analysis',
          schema: {
            type: 'object',
            additionalProperties: false,
            properties: {
              type: { type: 'string' },
              levels: {
                type: 'array',
                items: {
                  type: 'object',
                  additionalProperties: false,
                  properties: {
                    name: { type: 'string' },
                    value: { type: 'string' },
                    reference_range: { type: ['string', 'null'] },
                    what_it_is: { type: 'string' },
                    your_level_means: { type: 'string' },
                    why_it_matters: { type: 'string' },
                    possible_causes: { type: ['string', 'null'] },
                  },
                  required: [
                    'name',
                    'value',
                    'reference_range',
                    'what_it_is',
                    'your_level_means',
                    'why_it_matters',
                    'possible_causes',
                  ],
                },
              },
              concerns: { type: 'array', items: { type: 'string' } },
              summary: { type: 'string' },
            },
            required: ['type', 'levels', 'concerns', 'summary'],
          },
          strict: true,
        },
      },
    } as const;

    const resp = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(chatBody),
    });

    if (!resp.ok) {
      const text = await resp.text();
      return new Response(
        JSON.stringify({ success: false, error: 'OpenAI request failed', message: text }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const json = (await resp.json()) as any;
    const content = json?.choices?.[0]?.message?.content;
    let data: AnalysisData | null = null;
    try {
      data = typeof content === 'string' ? (JSON.parse(content) as AnalysisData) : null;
    } catch {
      // fallback: try to coerce
      data = null;
    }

    if (!data) {
      return new Response(
        JSON.stringify({ success: false, error: 'Parsing error', message: 'Failed to parse analysis JSON' }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Convert English summary to Urdu and generate audio using UpliftAI
    let audioUrl: string | undefined;
    if (data.summary) {
      try {
        // First, translate English summary to Urdu
        const translationResponse = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model: 'gpt-4o-2024-08-06',
            temperature: 0.3,
            messages: [
              { 
                role: 'system', 
                content: 'You are a medical translator. Translate the given English medical summary to Urdu. Keep it natural and easy to understand for patients. Return only the Urdu translation, no additional text.' 
              },
              { 
                role: 'user', 
                content: `Translate this medical summary to Urdu: ${data.summary}` 
              }
            ]
          })
        });

        let urduText = data.summary; // fallback to English if translation fails
        if (translationResponse.ok) {
          const translationJson = await translationResponse.json();
          const translatedText = translationJson?.choices?.[0]?.message?.content?.trim();
          if (translatedText) {
            urduText = translatedText;
          }
        }

        // Generate audio using UpliftAI with Urdu text
        const upliftApiKey = (globalThis as any).process?.env?.UPLIFTAI_API_KEY as string | undefined;
        if (upliftApiKey) {
          const audioResponse = await fetch('https://api.upliftai.org/v1/synthesis/text-to-speech', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${upliftApiKey}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              "voiceId": "v_8eelc901",
              "text": urduText,
              "outputFormat": "MP3_22050_128"
            })
          });

          if (audioResponse.ok) {
            // Get audio duration from headers
            const audioDuration = audioResponse.headers.get('x-uplift-ai-audio-duration');
            console.log(`Audio duration: ${audioDuration}ms`);

            // The response body is an audio blob
            const audioBlob = await audioResponse.blob();
            
            // Convert blob to base64 data URL for frontend
            const audioArrayBuffer = await audioBlob.arrayBuffer();
            const audioBase64 = arrayBufferToBase64(audioArrayBuffer);
            audioUrl = `data:audio/mp3;base64,${audioBase64}`;
          }
        }
      } catch (error) {
        console.error('Text-to-speech conversion failed:', error);
        // Continue without audio if TTS fails
      }
    }

    const id = generateTwoDigitId();
    // Save to Google Sheets (best-effort)
    try {
      const sheetResp = await fetch(`${new URL(req.url).origin}/api/report/save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, data }),
      });
      // ignore failures; continue returning analysis
      await sheetResp.text().catch(() => {});
    } catch {}

    return new Response(
      JSON.stringify({ 
        success: true, 
        id, 
        timestamp: new Date().toISOString(), 
        data: { ...data, audioUrl } 
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ success: false, error: 'Analysis failed', message: err?.message ?? 'Unknown error' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}