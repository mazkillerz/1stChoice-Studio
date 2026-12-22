Yjs 13.6.33 + lib0 0.2.121 (MIT), one file, `window.Y`. Built with esbuild 0.28.2:

    echo "export {Doc,Map,Text,UndoManager,applyUpdate,encodeStateAsUpdate,encodeStateVector,encodeStateVectorFromUpdate,mergeUpdates} from 'yjs';" > entry.js
    npx esbuild entry.js --bundle --minify --format=iife --global-name=Y --target=es2020 --legal-comments=none --outfile=yjs.js
