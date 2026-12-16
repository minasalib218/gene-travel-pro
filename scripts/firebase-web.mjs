// Run after firebase login. Only public browser configuration is written.
import {execFileSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
const project = 'gene-48cbd';
const id = '1:329911985396:web:e857c3f305acdc88ec2aa1';
function cli(...args) {
  return JSON.parse(execFileSync('npx',['-y','firebase-tools@latest',...args,'--project',project,'--json','--non-interactive'],{encoding:'utf8'})).result;
}
const config = cli('apps:sdkconfig','WEB',id).sdkConfig;
if (config.projectId !== project || config.appId !== id || !config.apiKey) throw Error('Unexpected Firebase config');
writeFileSync('.env.firebase.local', 'NEXT_PUBLIC_FIREBASE_APP_ID='+id+'\nNEXT_PUBLIC_FIREBASE_API_KEY='+config.apiKey+'\n',{flag:'wx'});
console.log('Copy the two settings in .env.firebase.local into .env.local and your deployment environment.');
