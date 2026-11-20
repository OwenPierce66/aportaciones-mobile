const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Lo que Gradle genera al compilar Android (miles de archivos, también dentro de cada librería
// de node_modules): sin esto, Metro se queda vigilándolos al 100 % de CPU y la vista web deja
// de responder mientras dura (y después de) un build.
config.resolver.blockList = [
  ...[].concat(config.resolver.blockList || []),
  /[\\/]android[\\/](?:build|\.gradle|\.cxx|app[\\/]build|app[\\/]\.cxx)[\\/].*/,
];

const SENTRY_WEB_STUB = path.resolve(__dirname, 'sentry.web.stub.js');

config.resolver.resolveRequest = (context, moduleName, platform) => {
  // En la web, Sentry (y cualquier archivo suyo) se cambia por funciones vacías.
  if (platform === 'web' && /^@sentry\/react-native(\/.*)?$/.test(moduleName)) {
    return { type: 'sourceFile', filePath: SENTRY_WEB_STUB };
  }
  // @tanstack/* declara "react-native": "src/index.ts" (TypeScript sin compilar).
  // Con esa fuente, los campos de tipo (getCurrentResult!: ...) de
  // InfiniteQueryObserver pisan los metodos heredados y rompen useInfiniteQuery.
  // Forzamos el build precompilado (campo "main") para estos paquetes.
  if (moduleName.startsWith('@tanstack/')) {
    return context.resolveRequest(
      { ...context, mainFields: ['main'] },
      moduleName,
      platform,
    );
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
