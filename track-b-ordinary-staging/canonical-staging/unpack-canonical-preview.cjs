'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');

const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const {SITE_ID,CONTEXT,DEPLOY_ID,DEPLOY_URL}=process.env;
assert.equal(process.versions.node.split('.')[0],'22');
assert(SITE_ID==='ad2b8286-7475-45eb-b6e5-8ae0e6d53d50'&&CONTEXT==='deploy-preview'&&
 /^[a-f0-9]{24}$/.test(DEPLOY_ID??'')&&DEPLOY_URL===`https://${DEPLOY_ID}--thuraya-client-staging.netlify.app`,
 'Exact unpublished Staging build context required');
const zipModule=path.join(__dirname,'zip.cjs');
assert.equal(sha(fs.readFileSync(zipModule)),'b7cb95d868cbf842b53bea2687508fc7ae0232ace73ada1df7ba402bbbab836b');
const archive=fs.readFileSync(path.join(__dirname,'delivery-831.zip'));
assert.equal(sha(archive),'b7ca5c1c92a6f1e1d9f4e3e932f6d1f0ff6ea4a3cb56d16d1561b8d879f74742');
const files=require(zipModule).files(archive);
assert.equal(files.length,25);
assert.equal(files.filter(row=>row.path.startsWith('staff/')).length,0);
const destination=path.join(__dirname,'publish');
fs.mkdirSync(destination);
for(const row of files){
 const target=path.resolve(destination,row.path);
 assert(target.startsWith(destination+path.sep));
 fs.mkdirSync(path.dirname(target),{recursive:true});
 fs.writeFileSync(target,row.data,{flag:'wx'});
}
console.log(JSON.stringify({site:SITE_ID,deployId:DEPLOY_ID,files:files.length,archiveSha256:sha(archive),unpublishedContext:true}));
