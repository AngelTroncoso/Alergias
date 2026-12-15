import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '1mb' }));

const PORT = Number(process.env.PORT) || 3000;
const pdbCache = new Map<string, string>();

async function fetchWithTimeout(url: string, options: RequestInit = {}, timeoutMs = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    return res;
  } finally {
    clearTimeout(timer);
  }
}

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'AllerCure-LATAM' });
});

app.get('/api/pdb/:pdbId', async (req, res) => {
  const pdbId = String(req.params.pdbId || '').trim().toUpperCase();
  if (!/^[A-Z0-9]{4}$/.test(pdbId)) {
    return res.status(400).json({ error: 'ID PDB inválido. Debe tener 4 caracteres alfanuméricos (ej. 5DM2).' });
  }

  const cached = pdbCache.get(pdbId);
  if (cached) {
    return res.json({ pdbId, source: 'cache', content: cached });
  }

  try {
    const url = `https://files.rcsb.org/download/${pdbId}.pdb`;
    const response = await fetchWithTimeout(url, {}, 15000);
    if (!response.ok) {
      return res.status(response.status).json({ error: `RCSB PDB devolvió estado ${response.status} para ${pdbId}.` });
    }
    const content = await response.text();
    pdbCache.set(pdbId, content);
    return res.json({ pdbId, source: 'rcsb', content });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error consultando RCSB PDB';
    return res.status(502).json({ error: `No se pudo conectar con RCSB PDB: ${message}` });
  }
});

app.post('/api/iedb/mhcii', async (req, res) => {
  const sequence = String(req.body?.sequence || '').trim().toUpperCase().replace(/[^A-Z]/g, '');
  const allele = String(req.body?.allele || 'HLA-DRB1*01:01').trim();
  const length = String(req.body?.length || '15').trim();

  if (sequence.length < 9 || sequence.length > 2000) {
    return res.status(400).json({ error: 'La secuencia debe tener entre 9 y 2000 aminoácidos.' });
  }

  try {
    const body = new URLSearchParams({
      method: 'recommended',
      sequence_text: sequence,
      allele,
      length,
    });

    const response = await fetchWithTimeout('https://tools.iedb.org/tools_api/mhcii/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    }, 15000);

    if (!response.ok) {
      return res.status(502).json({ error: `IEDB API devolvió estado ${response.status}` });
    }

    const rawText = await response.text();
    const lines = rawText.trim().split(/\r?\n/).filter(Boolean);
    if (lines.length < 2) {
      return res.status(502).json({ error: 'Respuesta IEDB sin resultados tabulares.' });
    }

    const headers = lines[0].split('\t').map((h) => h.trim());
    const rows = lines.slice(1).map((line) => {
      const cols = line.split('\t');
      const record: Record<string, string> = {};
      headers.forEach((h, idx) => {
        record[h] = (cols[idx] ?? '').trim();
      });
      return record;
    });

    return res.json({ source: 'iedb-live', allele, headers, rows });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error de red con IEDB';
    return res.status(502).json({ error: `IEDB API no disponible: ${message}` });
  }
});

app.get('/api/rfam/:familyId', async (req, res) => {
  const familyId = String(req.params.familyId || '').trim().toUpperCase();
  if (!/^RF\d{5}$/.test(familyId)) {
    return res.status(400).json({ error: 'ID Rfam inválido (formato esperado: RF00360).' });
  }

  try {
    const url = `https://rfam.org/family/${familyId}?content-type=application/json`;
    const response = await fetchWithTimeout(url, {}, 12000);
    if (!response.ok) {
      return res.status(response.status).json({ error: `Rfam devolvió estado ${response.status}` });
    }
    const data = await response.json();
    return res.json({ source: 'rfam-live', familyId, data });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error consultando Rfam';
    return res.status(502).json({ error: `No se pudo consultar Rfam: ${message}` });
  }
});

app.get('/api/pubchem/:compound', async (req, res) => {
  const compound = String(req.params.compound || '').trim();
  if (!compound || compound.length > 100) {
    return res.status(400).json({ error: 'Nombre de compuesto inválido.' });
  }

  try {
    const url = `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/${encodeURIComponent(
      compound
    )}/property/MolecularFormula,MolecularWeight,IUPACName,CanonicalSMILES,XLogP/JSON`;
    const response = await fetchWithTimeout(url, {}, 12000);
    if (!response.ok) {
      return res.status(response.status).json({ error: `PubChem devolvió estado ${response.status} para "${compound}".` });
    }
    const data = await response.json();
    return res.json({ source: 'pubchem-live', compound, data });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error consultando PubChem';
    return res.status(502).json({ error: `No se pudo consultar PubChem: ${message}` });
  }
});

async function startServer() {
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AllerCure-LATAM server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
