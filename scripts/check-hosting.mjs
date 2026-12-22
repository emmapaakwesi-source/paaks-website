import {get} from 'node:https';
const request=get('https://paakspurifiedwater.com/', {signal:AbortSignal.timeout(20000)}, response=>{
  const headers=response.headers;
  const expiry=Date.parse(response.socket.getPeerCertificate().valid_to);
  response.resume();
  function check(ok,name){
    console.log(name,ok?'PASS':'FAIL');
    if(!ok) process.exitCode=1;
  }
  check(response.statusCode===200,'Homepage HTTP 200');
  check(expiry-Date.now()>30*86400000,'TLS validity over 30 days');
  check(/(?:^|;)\s*max-age\s*=\s*[1-9]\d*\s*(?:;|$)/i.test(headers['strict-transport-security']||''),'HSTS');
  check(/^nosniff$/i.test(headers['x-content-type-options']||''),'MIME protection');
  check(/^(DENY|SAMEORIGIN)$/i.test(headers['x-frame-options']||'') ||
    /(?:^|;)\s*frame-ancestors\s+'(?:self|none)'\s*(?:;|$)/i.test(headers['content-security-policy']||''),'Frame protection');
});
request.on('error',error=>{
  console.error('HTTPS check unavailable',error.code||error.name);
  process.exitCode=1;
});
