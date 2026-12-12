import {copyFile, mkdir} from 'node:fs/promises';

await mkdir('public/vendor', {recursive:true});
await copyFile('node_modules/jszip/dist/jszip.min.js', 'public/vendor/jszip.min.js');
await copyFile('node_modules/docx-preview/dist/docx-preview.min.js', 'public/vendor/docx-preview.min.js');
