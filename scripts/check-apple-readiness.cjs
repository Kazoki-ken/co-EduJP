/** Read-only local Apple configuration check. Prints presence and public IDs, never key material. */
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const root=path.resolve(__dirname,'..'),backend=path.join(root,'apps/backend');
require(require.resolve('dotenv',{paths:[backend]})).config({path:path.join(backend,'.env')});
const missing=[];
for(const name of ['APPLE_TEAM_ID','APPLE_SIGNIN_KEY_ID','APPLE_APP_ID','APPLE_IAP_KEY_ID','APPLE_IAP_ISSUER_ID'])if(!process.env[name]?.trim())missing.push(name);
for(const name of ['APPLE_SIGNIN_PRIVATE_KEY_PATH','APPLE_IAP_PRIVATE_KEY_PATH']){
 try{const value=process.env[name];if(!value)throw Error('missing');const key=crypto.createPrivateKey(fs.readFileSync(path.resolve(backend,value)));if(key.asymmetricKeyType!=='ec'||key.asymmetricKeyDetails?.namedCurve!=='prime256v1')throw Error('Not ES256');}
 catch{missing.push(name+' (readable P-256 .p8 required)');}
}
if(!/^[a-f0-9]{64}$/i.test(process.env.APPLE_TOKEN_ENCRYPTION_KEY||''))missing.push('APPLE_TOKEN_ENCRYPTION_KEY (64 hex characters)');
for(const name of ['AppleRootCA-G2.cer','AppleRootCA-G3.cer'])try{if(!new crypto.X509Certificate(fs.readFileSync(path.join(backend,'certs',name))).ca)throw Error('Invalid certificate');}catch{missing.push('certs/'+name);}
const app=JSON.parse(fs.readFileSync(path.join(root,'apps/expo-preview/app.json'))).expo;
console.log('iOS bundle: '+app.ios.bundleIdentifier);
console.log('Apple login and StoreKit server setup: '+(missing.length?'INCOMPLETE':'CONFIGURED (real Sandbox purchase test still required)'));
if(missing.length){console.log('Missing settings:\n'+missing.map(v=>' - '+v).join('\n'));process.exitCode=1;}
