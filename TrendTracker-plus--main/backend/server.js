import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { VertexAI } from '@google-cloud/vertexai';
import { applicationDefault, getApps, initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import cron from 'node-cron';
import summarizeVideo from './videoSummarizer.js';

dotenv.config();

const app = express();
const port = Number(process.env.PORT) || 3001;
const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173')
  .split(',')
  .map(origin => origin.trim())
  .filter(Boolean);

app.use(cors({
  origin(origin, callback) {
    callback(null, !origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin));
  },
}));
app.use(express.json({ limit: '1mb' }));

let db = null;
let generativeModel = null;
let firebaseError = null;
let vertexError = null;

if (!process.env.PROJECT_ID || !process.env.LOCATION) {
  vertexError = 'PROJECT_ID and LOCATION must be configured.';
  console.warn(`Vertex AI is disabled: ${vertexError}`);
}
if (!process.env.PROJECT_ID) {
  firebaseError = 'PROJECT_ID must be configured.';
  console.warn(`Firebase Admin is disabled: ${firebaseError}`);
}

app.get('/health', (_req, res) => {
  const ready = Boolean(db && generativeModel);
  res.status(200).json({
    status: ready ? 'ok' : 'degraded',
    services: {
      firebase: db ? 'configured' : 'unavailable',
      vertexAI: generativeModel ? 'configured' : 'unavailable',
    },
  });
});

app.post('/api/summarize-video', async (req, res) => {
  const { videoUrl, prompt } = req.body ?? {};
  if (!videoUrl || !prompt) {
    return res.status(400).json({ error: 'Missing videoUrl or prompt in request body.' });
  }

  if (!generativeModel) {
    return res.status(503).json({ error: vertexError || 'Vertex AI is not configured.' });
  }

  try {
    const summary = await summarizeVideo(videoUrl, prompt);
    return res.json({ summary });
  } catch (error) {
    console.error('Error in /api/summarize-video:', error);
    return res.status(error.statusCode || 500).json({
      error: error.statusCode && error.statusCode < 500
        ? error.message
        : 'Failed to summarize video. Check backend logs.',
    });
  }
});

app.get('/api/stocks', async (_req, res) => {
  if (!db) return res.status(503).json({ error: firebaseError || 'Firebase is not configured.' });
  try {
    const snapshot = await db.collection('stocks').orderBy('lastUpdated', 'desc').get();
    return res.json(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
  } catch (error) {
    console.error('Error fetching stocks:', error);
    return res.status(503).json({ error: 'Unable to reach Firestore. Check backend credentials and logs.' });
  }
});

app.get('/api/stocks/:symbol', async (req, res) => {
  if (!/^[A-Za-z0-9.-]+$/.test(req.params.symbol)) {
    return res.status(400).json({ error: 'Invalid stock symbol.' });
  }
  if (!db) return res.status(503).json({ error: firebaseError || 'Firebase is not configured.' });

  try {
    const doc = await db.collection('stocks').doc(req.params.symbol).get();
    if (!doc.exists) return res.status(404).json({ error: 'Stock not found.' });
    return res.json({ id: doc.id, ...doc.data() });
  } catch (error) {
    console.error(`Error fetching stock ${req.params.symbol}:`, error);
    return res.status(503).json({ error: 'Unable to reach Firestore. Check backend credentials and logs.' });
  }
});

app.get('/api/social-movers', (_req, res) => {
  res.json([
    { name: 'Tesla', symbol: 'TSLA', change: '+5.2%', sentiment: 'positive', volume: '1.2M' },
    { name: 'Apple', symbol: 'AAPL', change: '-2.1%', sentiment: 'negative', volume: '800k' },
    { name: 'Google', symbol: 'GOOG', change: '+1.8%', sentiment: 'positive', volume: '650k' },
  ]);
});

app.get('/api/daily-trends', (_req, res) => {
  res.json([
    { keyword: 'AI Regulation', volume: '300K' },
    { keyword: 'Quantum Computing', volume: '150K' },
    { keyword: 'Next.js 15', volume: '120K' },
  ]);
});

const symbols = ['IBM', 'TSLA', 'AAPL', 'GOOG', 'MSFT', 'AMZN', 'TSCO.LON', 'RELIANCE.BSE'];

async function fetchAndStoreStockData() {
  if (!db || !generativeModel) return;
  const prompt = `You are a financial data API. For the following stock symbols, provide the current market price and the percentage change since the last market close. The symbols are: ${symbols.join(', ')}. Provide the output in a single, clean, parsable JSON array. Each object in the array must correspond to a symbol and have these exact keys: "symbol", "price" (as a number), "percentChange" (as a number), and "volume" (as a string like "1.2M" or "15.3K"). Do not include any introductory text, markdown formatting, or backticks. The output should be only the raw JSON array.`;
  const result = await generativeModel.generateContent(prompt);
  const responseText = result.response.text().replace(/```json|```/g, '').trim();
  const stockData = JSON.parse(responseText);
  if (!Array.isArray(stockData)) throw new Error('Vertex AI returned an invalid stock data response.');

  for (const stock of stockData) {
    if (!stock.symbol) continue;
    await db.collection('stocks').doc(stock.symbol).set({
      ...stock,
      price: Number(stock.price) || 0,
      percentChange: Number(stock.percentChange) || 0,
      lastUpdated: FieldValue.serverTimestamp(),
    }, { merge: true });
  }
}

async function initializeCloudServices() {
  if (!process.env.PROJECT_ID) return;

  let credential;
  try {
    credential = applicationDefault();
    await credential.getAccessToken();
    const firebaseApp = getApps().length
      ? getApps()[0]
      : initializeApp({ credential, projectId: process.env.PROJECT_ID });
    db = getFirestore(firebaseApp);
  } catch (error) {
    firebaseError = error.message;
    vertexError = 'Google Cloud credentials could not be loaded.';
    console.error('Cloud credentials are unavailable. Configure valid Application Default Credentials:', error);
    return;
  }

  if (!process.env.LOCATION) return;
  try {
    const vertexAI = new VertexAI({
      project: process.env.PROJECT_ID,
      location: process.env.LOCATION,
    });
    generativeModel = vertexAI.getGenerativeModel({ model: 'gemini-1.5-flash-001' });
  } catch (error) {
    vertexError = error.message;
    console.error('Vertex AI initialization failed:', error);
  }

  if (db && generativeModel) {
    cron.schedule('*/15 * * * *', () => {
      fetchAndStoreStockData().catch(error => console.error('Scheduled stock refresh failed:', error));
    });
  }
}

initializeCloudServices().catch(error => {
  console.error('Unexpected cloud service initialization failure:', error);
});

app.listen(port, '0.0.0.0', () => {
  console.log(`Backend listening on port ${port}.`);
});
