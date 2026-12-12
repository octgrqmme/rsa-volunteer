import {mkdir,writeFile} from 'node:fs/promises';
await mkdir('data',{recursive:true});
for (const [file,value] of Object.entries({
  'notion-snapshot.json':{},
  'project-document-2.2.json':{},
  'other-department-expenses-2026-11-07.json':{categories:[]}
})) {
  try {await writeFile('data/'+file,JSON.stringify(value),{flag:'wx'});}
  catch(error){if(error.code!=='EEXIST')throw error;}
}
