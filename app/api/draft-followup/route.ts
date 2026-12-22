import { NextResponse } from 'next/server'

type FollowUpRequest = {
  po?: {
    id?: string
    version?: number
    source?: string
    sku?: string
    quantity?: number
    extractedUnitPrice?: number
    priceConfidence?: number
  }
  quote?: {
    sku?: string
    quantity?: number
    unitPrice?: number
  }
  reason?: string
}

export async function POST(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY?.trim()

  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          'Draft unavailable: the server has no LLM provider key configured. You can still review the PO manually.',
      },
      { status: 503 },
    )
  }

  try {
    const body = (await request.json()) as FollowUpRequest
    const { po, quote, reason } = body

    if (
      !po?.id ||
      !quote?.sku ||
      typeof po.quantity !== 'number' ||
      typeof quote.quantity !== 'number' ||
      typeof po.extractedUnitPrice !== 'number' ||
      typeof quote.unitPrice !== 'number'
    ) {
      return NextResponse.json(
        { error: 'Draft unavailable: the PO or quote details are incomplete.' },
        { status: 400 },
      )
    }

    const prompt = [
      'Write a short, professional follow-up note for an internal purchase order reviewer.',
      'Say what needs to be checked and what to do next.',
      'Do not claim facts that are not in the supplied data.',
      po.source === 'Scan' &&
      po.priceConfidence !== undefined &&
      po.priceConfidence < 0.95
        ? 'This is a low-confidence scan. Recommend checking the original scan before contacting the buyer.'
        : '',
      `PO: ${po.id}, version ${po.version ?? 'unknown'}.`,
      `Source: ${po.source ?? 'unknown'}.`,
      `Extracted fields: SKU ${po.sku ?? 'unknown'}, quantity ${po.quantity}, unit price ₹${po.extractedUnitPrice}.`,
      `Approved quote: SKU ${quote.sku}, quantity ${quote.quantity}, unit price ₹${quote.unitPrice}.`,
      `Review reason: ${reason ?? 'No reason supplied.'}`,
      'Return only the editable note text.',
    ]
      .filter(Boolean)
      .join('\n')

    const providerResponse = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            maxOutputTokens: 512,
            thinkingConfig: {
              thinkingLevel: 'MINIMAL',
            },
          },
        }),
        cache: 'no-store',
      },
    )

    if (!providerResponse.ok) {
      const errorText = await providerResponse.text()
      console.error('Gemini API error:', providerResponse.status, errorText)
      return NextResponse.json(
        {
          error:
            'Draft unavailable right now. Please continue the PO review manually.',
        },
        { status: 502 },
      )
    }

    const result = (await providerResponse.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>
    }

    const draft = result.candidates?.[0]?.content?.parts
      ?.map((part) => part.text ?? '')
      .join('')
      .trim()

    if (!draft) {
      console.error('Gemini returned empty draft:', JSON.stringify(result))
      return NextResponse.json(
        {
          error:
            'Draft unavailable right now. Please continue the PO review manually.',
        },
        { status: 502 },
      )
    }

    return NextResponse.json({ draft })
  } catch (err) {
    console.error('Draft follow-up route error:', err)
    return NextResponse.json(
      {
        error:
          'Draft unavailable right now. Please continue the PO review manually.',
      },
      { status: 502 },
    )
  }
}