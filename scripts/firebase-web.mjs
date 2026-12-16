// Run after firebase login. Only public browser configuration is written.
import {execFileSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
const project = 'gene-48cbd';
const name = 'Gene Travel Web';
function cli(...args) {
  return JSON.parse(execFileSync('npx',['-y','firebase-tools@latest',...args,'--project',project,'--json','--non-interactive'],{encoding:'utf8'})).result;
}
const list = () => cli('apps:list','WEB').filter(a => a.displayName === name);
let apps = list();
if (!apps.length) {
  cli('apps:create','WEB',name);
  apps = list();
}
if (apps.length !== 1) throw Error('Check Gene Travel Web registrations in Firebase.');
const id = apps[0].appId;
const config = cli('apps:sdkconfig','WEB',id).sdkConfig;
if (config.projectId !== project || config.appId !== id || !config.apiKey) throw Error('Unexpected Firebase config');
writeFileSync('.env.firebase.local', 'NEXT_PUBLIC_FIREBASE_APP_ID='+id+'\nNEXT_PUBLIC_FIREBASE_API_KEY='+config.apiKey+'\n',{flag:'wx'});
console.log('Copy the two settings in .env.firebase.local into .env.local and your deployment environment.');
