import type { Plugin } from 'vite';

export default (exportVariableName: string, exportChunkName: string): Plugin => ({
    name: 'getAssetList',
    generateBundle(_options, bundle): void {
        const assets = Object.values(bundle);
        const chunkToModify = assets.find((asset) => asset.type === 'chunk' && asset.name === exportChunkName);
        if (chunkToModify?.type !== 'chunk') {
          throw new Error(`Could not find the chunk "${exportChunkName}".`);
        }

        const allAssetFileNames = assets.map((asset) => asset.fileName);
        chunkToModify.code = `
          window.${exportVariableName} = ${JSON.stringify(allAssetFileNames)};
          
          if (window.caches) {
            window.caches.open('site-cache').then((cache) => {
              cache.addAll(window.assets);
            })
          }

          ${chunkToModify.code}
        `;
    },
})
