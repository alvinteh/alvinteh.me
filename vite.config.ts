import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import { createHtmlPlugin } from 'vite-plugin-html';
import svgr from 'vite-plugin-svgr';

import AssetPreloaderScriptCreator from './src/utils/server/AssetPreloaderScriptCreator.ts';
import getAssetListPlugin from './src/vite-plugins/getAssetListPlugin.ts';

export default defineConfig({
  build: {
    // Keep the browser targets from Vite 6.
    target: ['es2020', 'edge88', 'firefox78', 'chrome87', 'safari14'],
    assetsInlineLimit: 256,
  },
  plugins: [
    react(),
    svgr({ svgrOptions: { ref: true }}),
    getAssetListPlugin('assets', 'index'),
    createHtmlPlugin({
      minify: true,
      inject: {
        data: {
          preloaderInitScript: AssetPreloaderScriptCreator.getPreloaderInitScript(),
          preloaderLibScript: AssetPreloaderScriptCreator.getPreloaderLibScript(),
          preloaderRunScript: AssetPreloaderScriptCreator.getPreloaderRunScript(),
        }
      }
    }),
  ],
});