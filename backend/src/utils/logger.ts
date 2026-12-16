type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'ok';

const LEVELS: Record<LogLevel, number> = { debug: 0, info: 1, ok: 1, warn: 2, error: 3 };

const envLevel = (process.env.LOG_LEVEL || '').toLowerCase() as LogLevel;
const defaultLevel: LogLevel = process.env.NODE_ENV === 'production' ? 'info' : 'debug';
const threshold = LEVELS[envLevel] ?? LEVELS[defaultLevel];

// Cores ANSI — on por defeito (ts-node-dev faz pipe, isTTY seria false);
// desativa com NO_COLOR=1 ou LOG_COLOR=0 (ex.: logs em ficheiro/CI)
const useColor = process.env.NO_COLOR === undefined && process.env.LOG_COLOR !== '0';
const C = {
  reset: '\x1b[0m',
  dim: '\x1b[2m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m',
  gray: '\x1b[90m',
} as const;

const COLORS: Record<LogLevel, string> = {
  debug: C.gray,
  info: C.cyan,
  ok: C.green,
  warn: C.yellow,
  error: C.red,
};

const LABELS: Record<LogLevel, string> = {
  debug: 'DEBUG',
  info: 'INFO',
  ok: 'OK',
  warn: 'WARN',
  error: 'ERROR',
};

const ts = () => new Date().toISOString();

function write(level: LogLevel, msg: string, meta?: unknown) {
  if (LEVELS[level] < threshold) return;

  const label = LABELS[level];
  const timestamp = useColor ? `${C.dim}${ts()}${C.reset}` : ts();
  const tag = useColor ? `${COLORS[level]}[${label}]${C.reset}` : `[${label}]`;
  let line = `${timestamp} ${tag} ${msg}`;

  if (meta !== undefined) {
    const metaStr = safeMeta(meta);
    line += useColor && level === 'error' ? `\n${C.red}${metaStr}${C.reset}` : ` ${metaStr}`;
  }

  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
}

function safeMeta(meta: unknown): string {
  if (meta instanceof Error) return `${meta.message}\n${meta.stack ?? ''}`;
  try {
    return JSON.stringify(meta);
  } catch {
    return String(meta);
  }
}

export const logger = {
  debug: (msg: string, meta?: unknown) => write('debug', msg, meta),
  info: (msg: string, meta?: unknown) => write('info', msg, meta),
  ok: (msg: string, meta?: unknown) => write('ok', msg, meta),
  warn: (msg: string, meta?: unknown) => write('warn', msg, meta),
  error: (msg: string, meta?: unknown) => write('error', msg, meta),
};
