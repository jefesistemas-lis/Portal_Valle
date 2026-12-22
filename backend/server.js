import express from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const app = express();
const PORT = Number.parseInt(process.env.PORT, 10) || 3000;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const publicDir = path.join(__dirname, '../frontend/dist');

const PILLAR_ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,48}$/;
const MAX_NOTE_LENGTH = 1000;
const MAX_NOTES_PER_PILLAR = 200;
const MAX_JSON_BODY = '10kb';

const trustProxyHops = Number.parseInt(process.env.TRUST_PROXY_HOPS, 10);
app.set('trust proxy', Number.isInteger(trustProxyHops) && trustProxyHops >= 0 ? trustProxyHops : 1);
app.set('json escape', true);
app.disable('x-powered-by');

const allowedOrigins = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:5174',
  'http://127.0.0.1:5174',
  ...(process.env.APP_ORIGIN || '').split(','),
]
  .map((origin) => origin.trim().replace(/\/$/, ''))
  .filter(Boolean);

const pillars = [
  {
    id: 'seguridad',
    title: 'Seguridad',
    subtitle: 'Visuales de Monitoreo Integral de Riesgos y Hábitos Seguros',
    description: 'Monitorea riesgos, reporta incidentes y promueve una cultura de trabajo seguro en planta.',
    metrics: ['Días sin incidentes', 'Inspecciones completadas', 'Capacitaciones realizadas'],
    module: 'Seguridad operativa',
    formats: {
      title: 'FORMATOS DILIGENCIAMIENTO DE HERRAMIENTAS - PLANTA VALLE',
      items: [
        { label: 'PREOPERACIONAL - HERRAMIENTAS DE VERTIMIENTO', url: 'https://forms.gle/itN3NmHB8u2ky3ea6' },
        { label: 'PREOPERACIONAL - COMPRESOR', url: 'https://forms.gle/4tHZtysF79LMutzy6' },
        { label: 'LISTA DE CHEQUEO PRE-OPERACIONAL DE LA CARRETA MANUAL', url: 'https://forms.gle/3niiGTZ8B1d7gTbMA' },
        { label: 'CHEQUEO PRE-OPERACIONAL DE LA CIZALLA', url: 'https://forms.gle/vVP6roxiLcZB6DiG7' },
        { label: 'CHEQUEO PRE-OPERACIONAL DE LA ESCALERA', url: 'https://forms.gle/pBJgaWJWfA9vc5g2A' },
        { label: 'LISTA DE CHEQUEO PRE-OPERACIONAL RAMPA DE ACCESO A VEHÍCULO', url: 'https://forms.gle/4AYqGCLaBgUR2TZK8' },
        { label: 'LISTA DE CHEQUEO PRE-OPERACIONAL DEL TOPELLANTAS', url: 'https://forms.gle/74rjBfZAMRraF9Qi8' },
        { label: 'INSPECCIÓN DE ELEMENTOS DE PROTECCIÓN PERSONAL', url: 'https://forms.gle/wU4jvdzGMygkMVvd6' },
        { label: 'INSPECCION DE GNV', url: 'https://forms.gle/pwNq1MHW8gQ9iXrk7' },
        { label: 'VISITAS AL AREA DE ESTIBAS', url: 'https://forms.gle/gZHYUkXUvXiDcB2c8' },
        { label: 'LISTA DE CHEQUEO PISTOLA NEUMATICA', url: 'https://forms.gle/HjzqQvpuD9GKePmQA' },
        { label: 'INSPECCION DE EQUIPOS PARA ATENCION A EMERGENCIAS', url: 'https://forms.gle/m7JjvgNpdhNcmFtY7' },
        { label: 'INSPECCION GENERAL - SEGURIDAD Y SALUD EN EL TRABAJO', url: 'https://forms.gle/hena37bUBYAUFeDK6' },
        { label: 'LISTA DE CHEQUEO DE HERRAMIENTAS MANUALES FIXING', url: 'https://forms.gle/MkW1Sa1H49MUgDVx8' },
        { label: 'LISTA DE CHEQUEO PREOPERACIONAL DE LA HIDROLAVADORA', url: 'https://forms.gle/qRfLrx2TrBLyg7Sk7' },
        { label: 'LISTA DE CHEQUEO HERRAMIENTAS MANUALES', url: 'https://forms.gle/SCYPpU37V2aXVorQA' },
      ],
    },
    programs: {
      title: 'PROGRAMAS DE SEGURIDAD',
      items: [
        { label: 'DESARROLLO SEGUIMIENTO DTOS', url: 'https://script.google.com/a/macros/lis.com.co/s/AKfycbyk0xQzUtNmeeShTsX8Y_ZE2T5Lao9_0ks52sTzwh2AaGy4vrjjI1BAzLZEdLLu6rOd/exec' },
        { label: 'SEGUIMIENTO CAPACITACIONES', url: 'https://script.google.com/a/macros/lis.com.co/s/AKfycby09kLrazTj9RCk1knaiP-e8dkE1BMap85zvpFsUiAVd22isDQpe1x7gSVyH0fJBHST/exec' },
      ],
    },
    visuals: {
      title: 'VISUALES DE MONITOREO INTEGRAL DE RIESGOS Y HÁBITOS SEGUROS',
      items: [
        { label: 'MONITOREO INTEGRAL', url: 'https://app.powerbi.com/view?r=eyJrIjoiZDQwNDk0YWUtNDNhMy00YjFjLTk2YjQtNGM2YTZhZDEyNmM1IiwidCI6IjI0MWQ1MTkyLTA2ZGYtNGQ4OS05N2NiLTE0NTMxYmJjYWI3MSIsImMiOjR9' },
      ],
    },
    notes: [],
  },
  {
    id: 'medio-ambiente',
    title: 'Medio Ambiente',
    subtitle: 'Optimizar recursos y reducir impacto',
    description: 'Administra consumo de agua, energía, emisiones y gestión de residuos para operar con eficiencia ambiental.',
    metrics: ['Consumo de agua', 'Energía por tonelada', 'Tasa de reciclaje'],
    module: 'Sostenibilidad',
    notes: [],
  },
  {
    id: 'calidad',
    title: 'Calidad',
    subtitle: 'Procesos estandarizados y consistentes',
    description: 'Controla la elaboración y envasado para garantizar la calidad de cada producto y cada marca.',
    metrics: ['No conformidades', 'Auditorías internas', 'Tasas de retrabajo'],
    module: 'Control de calidad',
    notes: [],
  },
  {
    id: 'mantenimiento',
    title: 'Mantenimiento',
    subtitle: 'Máxima eficiencia y menos paradas',
    description: 'Planifica el mantenimiento preventivo y reduce fallas para mantener la continuidad operativa.',
    metrics: ['Disponibilidad de equipos', 'Mantenimientos realizados', 'MTTR'],
    module: 'Gestión de activos',
    notes: [],
  },
  {
    id: 'logistica',
    title: 'Logística',
    subtitle: 'Eficiencia en manejo y distribución interna',
    description: 'Optimiza el almacenamiento, manejo de materiales y la distribución en planta para flujo productivo estable.',
    metrics: ['Rotación de inventario', 'Tiempo de desplazamiento', 'Exactitud de entregas'],
    module: 'Cadena interna',
    notes: [],
  },
  {
    id: 'gente-organizacion',
    title: 'Gente / Organización',
    subtitle: 'Capacitación y empoderamiento del personal',
    description: 'Fomenta el desarrollo continuo de operadores y la resolución directa de problemas desde el piso de planta.',
    metrics: ['Horas de capacitación', 'Satisfacción del equipo', 'Proyectos de mejora'],
    module: 'Talento humano',
    notes: [],
  },
  {
    id: 'gestion-mejora',
    title: 'Gestión / Mejora Continua',
    subtitle: 'KPIs y rutinas de control diario',
    description: 'Define indicadores, revisa rutinas diarias y alinea planes estratégicos a mediano plazo.',
    metrics: ['KPIs cumplidos', 'Revisiones diarias', 'Proyectos de mejora'],
    module: 'Planeación estratégica',
    programs: {
      title: 'DASHBOARDS DE GESTIÓN',
      items: [
        { label: 'Dashboard Layout ABC - Planta Valle', url: 'https://script.google.com/a/macros/lis.com.co/s/AKfycbwqbCO8y_X6Ncnw6gfdj-01qI1WwfGl_6JXo4llVvVsG4fx1JeiAjcR0asw7xW8edP1wQ/exec' },
      ],
    },
    notes: [],
  },
];

const globalLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 80,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiadas solicitudes, inténtalo nuevamente en un momento.' },
});

const notesLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiadas notas en poco tiempo, inténtalo más tarde.' },
});

function sanitizeText(input) {
  return String(input ?? '')
    .replace(/<[^>]*>/g, '')
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, '')
    .trim()
    .slice(0, MAX_NOTE_LENGTH);
}

function getPillarById(id) {
  if (typeof id !== 'string' || !PILLAR_ID_PATTERN.test(id)) return undefined;
  return pillars.find((item) => item.id === id);
}

function buildCsp(req) {
  const connectSrc = ["'self'", ...allowedOrigins];
  const directives = [
    ['default-src', ["'self'"]],
    ['base-uri', ["'self'"]],
    ['object-src', ["'none'"]],
    ['frame-ancestors', ["'none'"]],
    ['form-action', ["'self'"]],
    ['script-src', ["'self'"]],
    ['style-src', ["'self'", "'unsafe-inline'"]],
    ['img-src', ["'self'", 'data:', 'blob:']],
    ['font-src', ["'self'", 'data:']],
    ['media-src', ["'self'"]],
    ['manifest-src', ["'self'"]],
    ['worker-src', ["'self'"]],
    ['connect-src', connectSrc],
  ];
  if (req.secure) directives.push(['upgrade-insecure-requests', []]);
  return directives.map(([name, values]) => [name, ...values].join(' ')).join('; ');
}

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
    crossOriginOpenerPolicy: { policy: 'same-origin' },
    crossOriginResourcePolicy: { policy: 'same-origin' },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    strictTransportSecurity: false,
    frameguard: { action: 'deny' },
    noSniff: true,
    xDnsPrefetchControl: { allow: false },
    ieNoOpen: true,
    xPermittedCrossDomainPolicies: { permittedPolicies: 'none' },
  })
);

app.use((req, res, next) => {
  res.setHeader('Content-Security-Policy', buildCsp(req));
  res.setHeader('Permissions-Policy', 'accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=(), browsing-topics=()');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  if (req.secure) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

app.use((req, res, next) => {
  const origin = req.get('origin');
  if (origin && allowedOrigins.includes(origin.replace(/\/$/, ''))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Access-Control-Max-Age', '600');
  }
  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }
  next();
});

app.use(globalLimiter);
app.use(express.json({ limit: MAX_JSON_BODY, strict: true }));

app.use('/api', (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  next();
});

// Rutas de API
app.get('/api/pillars', (req, res) => {
  res.json(pillars.map(({ notes, ...rest }) => rest));
});

app.get('/api/pillars/:id', (req, res) => {
  const pillar = getPillarById(req.params.id);
  if (!pillar) {
    return res.status(404).json({ error: 'Pilar no encontrado' });
  }
  res.json(pillar);
});

app.post('/api/pillars/:id/notes', notesLimiter, (req, res) => {
  const pillar = getPillarById(req.params.id);
  if (!pillar) {
    return res.status(404).json({ error: 'Pilar no encontrado' });
  }

  if (!req.is('json')) {
    return res.status(415).json({ error: 'El contenido debe ser JSON' });
  }

  if (!req.body || typeof req.body.note !== 'string') {
    return res.status(400).json({ error: 'Nota inválida' });
  }

  const noteText = sanitizeText(req.body.note);
  if (!noteText) {
    return res.status(400).json({ error: 'Nota inválida' });
  }

  const note = { text: noteText, createdAt: new Date().toISOString() };
  pillar.notes.unshift(note);
  if (pillar.notes.length > MAX_NOTES_PER_PILLAR) {
    pillar.notes.length = MAX_NOTES_PER_PILLAR;
  }

  res.status(201).json({ message: 'Nota agregada', note });
});

app.get('/health', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({ status: 'ok', uptime: process.uptime() });
});

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada' });
});

// Servir estáticos y fallback para React (SPA)
const indexFile = path.join(publicDir, 'index.html');
const hasStaticBuild = fs.existsSync(indexFile);

if (hasStaticBuild) {
  app.use(
    express.static(publicDir, {
      etag: true,
      lastModified: true,
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('index.html')) {
          res.setHeader('Cache-Control', 'no-cache');
        } else if (/-[A-Za-z0-9_-]{8,}\.(js|css|woff2?|png|jpe?g|gif|svg|webp|ico)$/i.test(filePath)) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        } else {
          res.setHeader('Cache-Control', 'public, max-age=3600');
        }
      },
    })
  );

  app.get('*', (req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(indexFile);
  });
}

app.use((req, res) => {
  res.status(404).json({ error: 'Recurso no encontrado' });
});

app.use((err, req, res, next) => {
  if (err && err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'El contenido enviado es demasiado grande' });
  }
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ error: 'JSON inválido' });
  }
  if (res.headersSent) {
    return next(err);
  }
  console.error(err);
  res.status(500).json({ error: 'Error interno del servidor' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Portal Valle backend escuchando en el puerto ${PORT}`);
});
