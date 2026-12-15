const LEVELS = { debug: 10, info: 20, warn: 30, error: 40, silent: 100 };

const configured = (import.meta.env.VITE_LOG_LEVEL || "").toLowerCase();
const threshold =
  LEVELS[configured] ?? (import.meta.env.DEV ? LEVELS.debug : LEVELS.warn);

function write(level, scope, message, meta) {
  if (LEVELS[level] < threshold) return;
  const prefix = `${new Date().toISOString()} ${level.toUpperCase()} [${scope}]`;
  const fn = console[level] || console.log;
  if (meta === undefined) fn(prefix, message);
  else fn(prefix, message, meta);
}

export function createLogger(scope) {
  return {
    debug: (message, meta) => write("debug", scope, message, meta),
    info: (message, meta) => write("info", scope, message, meta),
    warn: (message, meta) => write("warn", scope, message, meta),
    error: (message, meta) => write("error", scope, message, meta),
  };
}
