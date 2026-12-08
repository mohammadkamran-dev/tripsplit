import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '256kb' }));

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.post('/api/gemini/stop-suggestions', async (req, res) => {
  const stopName = typeof req.body?.stopName === 'string' ? req.body.stopName.trim() : '';
  const prevStopName = typeof req.body?.prevStopName === 'string' ? req.body.prevStopName.trim() : '';
  const modeToStop = typeof req.body?.modeToStop === 'string' ? req.body.modeToStop.trim() : '';
  const tripName = typeof req.body?.tripName === 'string' ? req.body.tripName.trim() : '';

  if (!stopName || stopName.length > 140) {
    res.status(400).json({ error: 'Valid stopName is required.' });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    res.status(503).json({
      error: 'AI suggestions are temporarily unavailable because Gemini API key is not configured.',
      fallback: {
        travelTimeNote: prevStopName
          ? `Plan buffer time for your ${modeToStop || 'route'} leg from ${prevStopName} to ${stopName}.`
          : `Arrive with extra time to explore ${stopName} at a relaxed pace.`,
        places: [
          `${stopName} historic center & landmark walk`,
          `Local artisan market near ${stopName}`,
          `Sunset viewpoint or heritage quarter in ${stopName}`,
        ],
        localFood: [
          `Regional specialty thali or signature platter`,
          `Popular street-side tea/coffee & savory snacks`,
          `Traditional local dessert at a family-run eatery`,
        ],
      },
    });
    return;
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const legContext = prevStopName
      ? `The traveler arrives from "${prevStopName}" via ${modeToStop || 'road/rail'}.`
      : 'This is the starting point or an early stop on the trip.';

    const prompt = `You are a practical travel guide for TripSplit (${tripName || 'group trip'}).
Provide concise, helpful travel suggestions for the stop "${stopName}". ${legContext}
STRICT RULE: Provide travel time context, 3 must-see places, and 3 local foods/dishes only. NEVER mention prices, costs, budgets, or currency.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            travelTimeNote: {
              type: Type.STRING,
              description: 'Short 1-sentence practical travel time or arrival timing tip (no prices).',
            },
            places: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '3 recommended places or sights to visit at this stop.',
            },
            localFood: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '3 local dishes or food spots to try at this stop (no prices).',
            },
          },
          required: ['travelTimeNote', 'places', 'localFood'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    res.json({ suggestions: parsed });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch AI suggestions.';
    const status = message.includes('429') || message.toLowerCase().includes('quota') ? 429 : 502;
    res.status(status).json({
      error:
        status === 429
          ? 'Suggestion quota reached right now. Showing offline travel tips instead.'
          : 'Could not reach AI travel guide right now. Showing general tips instead.',
      fallback: {
        travelTimeNote: prevStopName
          ? `Allow extra transit buffer between ${prevStopName} and ${stopName}.`
          : `Check local opening hours before heading out in ${stopName}.`,
        places: [
          `Main heritage square in ${stopName}`,
          `Central cultural museum or fort in ${stopName}`,
          `Scenic evening promenade in ${stopName}`,
        ],
        localFood: [
          `Regional breakfast specialty in ${stopName}`,
          `Local spiced tea and evening snacks`,
          `Signature regional dinner dish`,
        ],
      },
    });
  }
});

async function startServer() {
  const httpServer = http.createServer(app);

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: hmrDisabled ? false : { server: httpServer },
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`TripSplit server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
