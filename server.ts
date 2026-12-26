import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI } from '@google/genai';

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

function getTodayInIST(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value || '2026';
  const m = parts.find((p) => p.type === 'month')?.value || '01';
  const d = parts.find((p) => p.type === 'day')?.value || '01';
  return `${y}-${m}-${d}`;
}

function normalizeRecipientCheck(recipientText: string): boolean {
  const low = (recipientText || '').toLowerCase();
  const compactDigits = low.replace(/\D/g, '');
  return (
    low.includes('kalyan') ||
    low.includes('hardik') ||
    low.includes('patidar') ||
    low.includes('8005734896') ||
    compactDigits.includes('8005734896')
  );
}

function normalizeStatusCheck(statusText: string): boolean {
  const low = (statusText || '').toLowerCase();
  const hasFailure =
    low.includes('fail') ||
    low.includes('pending') ||
    low.includes('processing') ||
    low.includes('declin') ||
    low.includes('cancel') ||
    low.includes('reversed');
  if (hasFailure) return false;
  return (
    low.includes('completed') ||
    low.includes('paid successfully') ||
    low.includes('payment successful') ||
    low.includes('successful') ||
    low.includes('success') ||
    low.includes('paid') ||
    low.includes('sent')
  );
}

const VERIFY_SCHEMA = {
  type: 'object',
  properties: {
    isPaymentReceipt: {
      type: 'boolean',
      description: 'True only if this image is a genuine UPI / PhonePe / GPay / Paytm / bank payment confirmation screenshot.',
    },
    utrNumber: {
      type: 'string',
      description: 'Exact 12-digit UPI Reference / UTR / Transaction Ref number (digits only). Empty string if unreadable or missing.',
    },
    paidAmount: {
      type: 'number',
      description: 'Exact numeric amount paid in INR (e.g. 4599). 0 if unreadable or missing.',
    },
    paymentStatus: {
      type: 'string',
      description: 'Exact payment status displayed (e.g., "Completed", "Paid Successfully", "Pending", "Failed").',
    },
    paymentDateISO: {
      type: 'string',
      description: 'Payment date normalized to YYYY-MM-DD (using the year shown, or empty string if unreadable).',
    },
    paymentDateDisplay: {
      type: 'string',
      description: 'Exact date/time text printed on the payment screenshot.',
    },
    recipientName: {
      type: 'string',
      description: 'Recipient name and/or UPI ID / phone number shown on the screenshot (combine both if both appear).',
    },
    looksTampered: {
      type: 'boolean',
      description: 'True if fonts, alignment, overlays, or numbers look visibly edited, pasted, or suspicious.',
    },
    notes: {
      type: 'string',
      description: 'One short plain-English sentence describing any issue or confirmation detail.',
    },
  },
  required: [
    'isPaymentReceipt',
    'utrNumber',
    'paidAmount',
    'paymentStatus',
    'paymentDateISO',
    'paymentDateDisplay',
    'recipientName',
    'looksTampered',
    'notes',
  ],
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '8mb' }));

  app.post('/api/verify-payment-screenshot', async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        res.status(503).json({
          error:
            'Gemini Vision API key is not configured on the server yet. Please check Settings > Secrets.',
        });
        return;
      }

      const body = req.body ?? {};
      const imageDataUrl = typeof body.imageDataUrl === 'string' ? body.imageDataUrl : '';
      const expectedAmountRaw = Number(body.expectedAmount);
      const expectedAmount =
        Number.isFinite(expectedAmountRaw) && expectedAmountRaw > 0
          ? Math.round(expectedAmountRaw)
          : 0;
      const clientToday =
        typeof body.todayISO === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.todayISO)
          ? body.todayISO
          : '';
      const todayISO = clientToday || getTodayInIST();

      const match = imageDataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/);
      if (!match) {
        res.status(400).json({ error: 'Invalid screenshot format. Please upload a JPG, PNG, or WebP image.' });
        return;
      }

      const mimeType = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
      const base64Data = match[2];

      if (!ALLOWED_MIME_TYPES.has(mimeType)) {
        res.status(400).json({ error: 'Unsupported image type. Please upload JPG, PNG, or WebP.' });
        return;
      }

      if (base64Data.length > 6_500_000) {
        res.status(413).json({ error: 'Screenshot file is too large. Please upload an image under 4 MB.' });
        return;
      }

      const prompt = [
        'You are a strict Indian UPI payment verification OCR auditor for Kalyan Home Cleaning Services (Ahmedabad).',
        'Examine this PhonePe / Google Pay / Paytm / BHIM / Bank UPI screenshot carefully and extract the exact printed fields.',
        `Today's reference date in India (IST) is ${todayISO}.`,
        'Rules:',
        '1. For utrNumber, return ONLY the 12-digit UTR / UPI Reference No. digits (strip spaces). Do NOT invent digits if missing or blurry.',
        '2. For paidAmount, return the exact numeric INR amount paid.',
        '3. For paymentStatus, copy the status text exactly (e.g. "Completed", "Transaction Successful", "Paid Successfully", "Pending", "Failed").',
        '4. For paymentDateISO, convert the payment date to YYYY-MM-DD.',
        '5. For recipientName, include BOTH the payee name and UPI ID / phone number if shown.',
        '6. Mark looksTampered true if the screenshot looks edited, digitally overlaid, cropped to hide key fields, or fake.',
        '7. Mark isPaymentReceipt false if this is not a UPI payment confirmation screenshot.',
      ].join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: [
          {
            type: 'image',
            mime_type: mimeType,
            data: base64Data,
          },
          {
            type: 'text',
            text: prompt,
          },
        ],
        system_instruction:
          'Be strict and accurate. Never guess unreadable UTR digits or amounts. Return valid JSON matching the schema.',
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: VERIFY_SCHEMA,
        },
        generation_config: {
          thinking_level: 'low',
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({
          error: 'Could not read details from this screenshot. Please upload a clearer payment confirmation image.',
        });
        return;
      }

      let parsed: {
        isPaymentReceipt: boolean;
        utrNumber: string;
        paidAmount: number;
        paymentStatus: string;
        paymentDateISO: string;
        paymentDateDisplay: string;
        recipientName: string;
        looksTampered: boolean;
        notes: string;
      };

      try {
        parsed = JSON.parse(rawText);
      } catch {
        res.status(502).json({
          error: 'Verification returned an unreadable response. Please retry with a clearer screenshot.',
        });
        return;
      }

      const cleanedUtr = String(parsed.utrNumber || '').replace(/\D/g, '');
      const paidAmount = Number.isFinite(Number(parsed.paidAmount))
        ? Math.max(0, Math.round(Number(parsed.paidAmount)))
        : 0;
      const paymentStatus = String(parsed.paymentStatus || '').trim();
      const paymentDateISO = String(parsed.paymentDateISO || '').trim();
      const paymentDateDisplay = String(parsed.paymentDateDisplay || paymentDateISO || '').trim();
      const recipientName = String(parsed.recipientName || '').trim();

      const checks = {
        genuineReceipt: Boolean(parsed.isPaymentReceipt) && !parsed.looksTampered,
        utrValid: /^\d{12}$/.test(cleanedUtr),
        amountPositive: paidAmount > 0,
        amountMatchesExpected:
          expectedAmount === 0 ? paidAmount > 0 : Math.abs(paidAmount - expectedAmount) <= 1,
        statusValid: normalizeStatusCheck(paymentStatus),
        dateValid: paymentDateISO === todayISO,
        recipientValid: normalizeRecipientCheck(recipientName),
      };

      const allChecksPassed =
        checks.genuineReceipt &&
        checks.utrValid &&
        checks.amountPositive &&
        checks.statusValid &&
        checks.dateValid &&
        checks.recipientValid;

      res.json({
        extracted: {
          utrNumber: cleanedUtr,
          paidAmount,
          paymentStatus,
          paymentDateISO,
          paymentDateDisplay,
          recipientName,
          looksTampered: Boolean(parsed.looksTampered),
          notes: String(parsed.notes || '').trim(),
        },
        checks,
        allChecksPassed,
        todayISO,
        expectedAmount,
      });
    } catch (error) {
      console.error('Payment screenshot verification failed:', error);
      const message =
        error instanceof Error ? error.message : 'Verification failed due to a server error.';
      res.status(500).json({ error: message });
    }
  });

  const FACE_VERIFY_SCHEMA = {
    type: 'object',
    properties: {
      hasClearHumanFace: {
        type: 'boolean',
        description: 'True only if a clear, well-lit, unobstructed real human face is directly visible in the selfie.',
      },
      faceCount: {
        type: 'number',
        description: 'Number of human faces clearly visible in the photo (0 if none).',
      },
      looksLivePerson: {
        type: 'boolean',
        description: 'True if this appears to be a live camera selfie of a real person; false if it looks like a photo of a screen, printed picture, poster, cartoon, mask, or blank surface.',
      },
      confidence: {
        type: 'string',
        description: 'One of "high", "medium", or "low".',
      },
      notes: {
        type: 'string',
        description: 'One short plain-English sentence explaining the face verification result.',
      },
    },
    required: ['hasClearHumanFace', 'faceCount', 'looksLivePerson', 'confidence', 'notes'],
  };

  app.post('/api/verify-face-selfie', async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        res.status(503).json({
          error:
            'Gemini Vision API key is not configured on the server yet. Please check Settings > Secrets.',
        });
        return;
      }

      const body = req.body ?? {};
      const imageDataUrl = typeof body.imageDataUrl === 'string' ? body.imageDataUrl : '';
      const match = imageDataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/);
      if (!match) {
        res.status(400).json({ error: 'Invalid selfie image format. Please retake a live camera selfie.' });
        return;
      }

      const mimeType = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
      const base64Data = match[2];

      if (!ALLOWED_MIME_TYPES.has(mimeType)) {
        res.status(400).json({ error: 'Unsupported image type. Please retake using the live camera.' });
        return;
      }

      if (base64Data.length > 4_000_000) {
        res.status(413).json({ error: 'Selfie image is too large. Please retake the photo.' });
        return;
      }

      const prompt = [
        'You are a strict identity safety auditor verifying an on-site field technician selfie for Kalyan Home Cleaning Services (Ahmedabad).',
        'Inspect this camera selfie carefully and confirm:',
        '1. Is there exactly ONE clear, unobstructed, real human face visible (eyes, nose, mouth discernible, not too dark or blurry)?',
        '2. Does this look like a real live selfie (NOT a photo of another phone/laptop screen, printed photo, wall, floor, ceiling, ceiling fan, logo, or object)?',
        '3. If covered by a mask/hand/helmet, heavily blurred, too dark, or showing no face, mark hasClearHumanFace false.',
        '4. Set confidence to "high", "medium", or "low".',
      ].join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: [
          {
            type: 'image',
            mime_type: mimeType,
            data: base64Data,
          },
          {
            type: 'text',
            text: prompt,
          },
        ],
        system_instruction:
          'Be strict about home-safety identity checks. Return valid JSON matching the schema.',
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: FACE_VERIFY_SCHEMA,
        },
        generation_config: {
          thinking_level: 'low',
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({
          error: 'Could not analyze the selfie right now. Please retake in good lighting.',
        });
        return;
      }

      let parsed: {
        hasClearHumanFace: boolean;
        faceCount: number;
        looksLivePerson: boolean;
        confidence: string;
        notes: string;
      };

      try {
        parsed = JSON.parse(rawText);
      } catch {
        res.status(502).json({
          error: 'Face verification returned an unreadable response. Please retake the selfie.',
        });
        return;
      }

      const faceCount = Math.max(0, Math.round(Number(parsed.faceCount) || 0));
      const confidenceRaw = String(parsed.confidence || 'low').toLowerCase();
      const confidence =
        confidenceRaw === 'high' || confidenceRaw === 'medium' ? confidenceRaw : 'low';
      const hasClearHumanFace = Boolean(parsed.hasClearHumanFace);
      const looksLivePerson = Boolean(parsed.looksLivePerson);
      const verified =
        hasClearHumanFace &&
        faceCount === 1 &&
        looksLivePerson &&
        confidence !== 'low';

      res.json({
        verified,
        hasClearHumanFace,
        faceCount,
        looksLivePerson,
        confidence,
        notes: String(parsed.notes || '').trim(),
      });
    } catch (error) {
      console.error('Live face selfie verification failed:', error);
      const message =
        error instanceof Error ? error.message : 'Face verification failed due to a server error.';
      res.status(500).json({ error: message });
    }
  });

  const AADHAAR_VERIFY_SCHEMA = {
    type: 'object',
    properties: {
      looksLikeAadhaar: {
        type: 'boolean',
        description: 'True if the image clearly shows an Indian Aadhaar card (front or e-Aadhaar).',
      },
      isReadable: {
        type: 'boolean',
        description: 'True if the card photo and text appear reasonably clear and legible.',
      },
      notes: {
        type: 'string',
        description: 'Short plain-English sentence explaining the result. NEVER include any Aadhaar number digits.',
      },
    },
    required: ['looksLikeAadhaar', 'isReadable', 'notes'],
  };

  app.post('/api/verify-aadhaar-card', async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        res.status(503).json({
          error: 'Gemini Vision API key is not configured on the server yet.',
        });
        return;
      }

      const body = req.body ?? {};
      const imageDataUrl = typeof body.imageDataUrl === 'string' ? body.imageDataUrl : '';
      const match = imageDataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/);
      if (!match) {
        res.status(400).json({ error: 'Invalid Aadhaar image format.' });
        return;
      }

      const mimeType = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
      const base64Data = match[2];

      if (!ALLOWED_MIME_TYPES.has(mimeType)) {
        res.status(400).json({ error: 'Unsupported image type.' });
        return;
      }

      if (base64Data.length > 4_000_000) {
        res.status(413).json({ error: 'Aadhaar image is too large.' });
        return;
      }

      const prompt = [
        'You are verifying a partner onboarding ID document for Kalyan Home Cleaning Services (Ahmedabad).',
        'Check ONLY:',
        '1. Does this image appear to be an Indian Aadhaar card (or e-Aadhaar)?',
        '2. Is the document reasonably clear and readable (not completely blank, blurry, or an unrelated photo)?',
        'IMPORTANT PRIVACY RULE: Do NOT repeat, transcribe, or return the Aadhaar number or any personal ID digits in your notes.',
      ].join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: [
          { type: 'image', mime_type: mimeType, data: base64Data },
          { type: 'text', text: prompt },
        ],
        system_instruction:
          'Verify document type and clarity only. Never echo Aadhaar numbers. Return valid JSON matching the schema.',
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: AADHAAR_VERIFY_SCHEMA,
        },
        generation_config: {
          thinking_level: 'low',
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'Could not scan Aadhaar card right now.' });
        return;
      }

      let parsed: { looksLikeAadhaar: boolean; isReadable: boolean; notes: string };
      try {
        parsed = JSON.parse(rawText);
      } catch {
        res.status(502).json({ error: 'Aadhaar scan returned an unreadable response.' });
        return;
      }

      const looksLikeAadhaar = Boolean(parsed.looksLikeAadhaar);
      const isReadable = Boolean(parsed.isReadable);
      // Strip any accidental 4+ digit sequences from notes for extra privacy
      const safeNotes = String(parsed.notes || '')
        .replace(/\d{4,}/g, '****')
        .trim();

      res.json({
        verified: looksLikeAadhaar && isReadable,
        looksLikeAadhaar,
        isReadable,
        notes: safeNotes || (looksLikeAadhaar ? 'Aadhaar card photo looks clear.' : 'Please verify this ID manually.'),
      });
    } catch (error) {
      console.error('Aadhaar card scan failed:', error);
      const message =
        error instanceof Error ? error.message : 'Aadhaar scan failed due to a server error.';
      res.status(500).json({ error: message });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get(/.*/, (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

void startServer();
