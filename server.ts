import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '10mb' }));

// Initialize GoogleGenAI
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || '',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

// Server-side Gemini analysis endpoint
app.post('/api/gemini/analyze', async (req, res) => {
  try {
    const { prompt, businessContext } = req.body;
    
    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ 
        error: 'La clé API Gemini (GEMINI_API_KEY) n\'est pas configurée dans les secrets de l\'application.' 
      });
    }

    const systemInstruction = `
Tu es un conseiller expert pour les entrepreneurs et entreprises individuelles en France (statut Micro-entreprise / Auto-entrepreneur, Profession Libérale, EI au réel).
Tu as accès aux données réelles de l'utilisateur (factures, clients, transactions) fournies dans le contexte.
Aide l'utilisateur à analyser ses finances, calculer ses cotisations sociales URSSAF, ses impôts, optimiser sa trésorerie ou rédiger des documents professionnels (e-mails de relance, propositions commerciales).
Sois très précis, professionnel, chaleureux et donne des conseils adaptés à la législation française en vigueur.
Rédige tes réponses en français et au format Markdown propre.
`;

    const userMessage = `
Contexte de l'entreprise :
${JSON.stringify(businessContext, null, 2)}

Question / Demande :
${prompt}
`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: [
        { role: 'user', parts: [{ text: userMessage }] }
      ],
      config: {
        systemInstruction: systemInstruction,
        temperature: 0.7,
      }
    });

    res.json({ text: response.text });
  } catch (error: any) {
    console.error('Error calling Gemini:', error);
    res.status(500).json({ error: error.message || 'Erreur lors de la génération par l\'IA.' });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[SoloBiz Server] Running on http://localhost:${PORT}`);
  });
}

startServer();
