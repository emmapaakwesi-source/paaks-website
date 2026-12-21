// Offline consent tests. No browser, Google requests or WhatsApp enquiries are sent.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const KEY='paaks-analytics-consent-v1';
const ID='G-LHG0RWV5QK';
const source=readFileSync('src/app/analytics.tsx','utf8');
const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
function harness({host='paakspurifiedwater.com',stored=null,blocked=false,writeBlocked=false,path='/',id=ID}={}){
  const states=[],dependencies=[],effects=[],effectFunctions=new Map(),cleanups=new Map(),scripts=[],listeners=new Map();
  let cursor=0,dirty=false,reloads=0,tree;
  const storage=new Map(stored===null?[]:[[KEY,stored]]);
  const window={location:{hostname:host,origin:'https://'+host,pathname:path,search:'?name=PRIVATE_TEST_VALUE',hash:'#PRIVATE_TEST_VALUE',reload(){reloads++;}},localStorage:{
    getItem(key){if(blocked)throw Error('Storage blocked');return storage.get(key)??null;},
    setItem(key,value){if(blocked||writeBlocked)throw Error('Storage blocked');storage.set(key,value);},
    removeItem(key){if(blocked||writeBlocked)throw Error('Storage blocked');storage.delete(key);}
  }};
  const document={title:'PAAKS Purified Water',getElementById(id){return scripts.find(s=>s.id===id);},createElement(tag){assert.equal(tag,'script');return {};},head:{appendChild(s){scripts.push(s);}},
    addEventListener(name,fn){listeners.set(name,fn);},removeEventListener(name){listeners.delete(name);}};
  const react={useState(initial){const i=cursor++;if(!(i in states))states[i]=initial;return [states[i],value=>{if(states[i]!==value){states[i]=value;dirty=true;}}];},
    useRef(initial){const i=cursor++;if(!(i in states))states[i]={current:initial};return states[i];},
    useEffect(fn,deps){const i=cursor++;effectFunctions.set(i,fn);const prev=dependencies[i];if(!prev||deps.some((d,j)=>d!==prev[j])){dependencies[i]=deps;effects.push(()=>{cleanups.get(i)?.();cleanups.set(i,fn());});}}};
  const module={exports:{}};
  vm.runInNewContext(code,{exports:module.exports,module,window,document,process:{env:{NEXT_PUBLIC_GA_MEASUREMENT_ID:id}},require(name){
    if(name==='react')return react;
    if(name==='next/navigation')return {usePathname:()=>path};
    if(name==='react/jsx-runtime')return {jsx:(type,props)=>({type,props}),jsxs:(type,props)=>({type,props}),Fragment:'fragment'};
    throw Error('Unexpected import '+name);
  }});
  function render(){for(let n=0;n<8;n++){cursor=0;dirty=false;tree=module.exports.default();while(effects.length)effects.shift()();if(!dirty)return tree;}throw Error('Unstable render');}
  function find(node,label){if(!node)return;if(Array.isArray(node)){for(const child of node){const found=find(child,label);if(found)return found;}return;}if(typeof node!=='object')return;if(node.type==='button'&&node.props.children===label)return node;return find(node.props?.children,label);}
  render();
  return {window,scripts,listeners,storage,render,
    navigate(next){path=next;window.location.pathname=next;document.title=next+' | PAAKS Purified Water';render();},
    replayEffects(){for(const [i,fn] of effectFunctions){cleanups.get(i)?.();cleanups.set(i,fn());}render();},
    click(label){const button=find(tree,label);assert(button,'Missing '+label);button.props.onClick();render();},has(label){return !!find(tree,label);},commands(){return Array.from(window.dataLayer??[],x=>Array.from(x));},get reloads(){return reloads;}};
}

const pageViews=h=>h.commands().filter(x=>x[0]==='event'&&x[1]==='page_view');

const fresh=harness();
assert.equal(fresh.scripts.length,0);
assert.equal(fresh.window.dataLayer,undefined);
assert(fresh.has('Allow analytics')&&fresh.has('Decline'));
fresh.click('Allow analytics');
assert.equal(fresh.storage.get(KEY),'accepted');
assert.equal(fresh.scripts.length,1);
assert.equal(fresh.scripts[0].src,'https://www.googletagmanager.com/gtag/js?id='+ID);
assert.equal(Object.prototype.toString.call(fresh.window.dataLayer[0]),'[object Arguments]');
const commands=fresh.commands();
assert.equal(commands[0][0],'consent');
assert.equal(commands[0][1],'default');
for(const key of ['analytics_storage','ad_storage','ad_user_data','ad_personalization'])assert.equal(commands[0][2][key],'denied');
assert.equal(commands[2][2].analytics_storage,'granted');
const config=commands.find(x=>x[0]==='config');
assert.equal(config[1],ID);
assert.equal(config[2].send_page_view,false,'Automatic page-load event must not duplicate the explicit event');
assert.equal(config[2].allow_google_signals,false);
assert.equal(config[2].allow_ad_personalization_signals,false);
assert.equal(pageViews(fresh).length,1,'Acceptance must send one initial view');
assert.equal(pageViews(fresh)[0][2].page_location,'https://paakspurifiedwater.com/');
assert.equal(pageViews(fresh)[0][2].page_referrer,'');
assert.equal(pageViews(fresh)[0][2].send_to,ID);
fresh.render();assert.equal(fresh.scripts.length,1);
fresh.replayEffects();assert.equal(pageViews(fresh).length,1,'Effect replays must not duplicate a view');
const before=fresh.commands().length;
fresh.listeners.get('click')({target:{closest:()=>({getAttribute:()=> 'https://wa.me/233596531880?text=PRIVATE_TEST_VALUE'})}});
fresh.listeners.get('click')({target:{closest:()=>({getAttribute:()=> 'tel:+233596531880'})}});
fresh.listeners.get('submit')({target:{closest:()=>true,matches:()=>false}});
assert.equal(fresh.commands().length,before+2,'Invalid forms must not become analytics enquiries');
fresh.listeners.get('submit')({target:{closest:()=>true,matches:()=>true,get elements(){throw Error('Customer fields must not be read');}}});
const events=fresh.commands().filter(x=>x[0]==='event'&&x[1]!=='page_view');
assert.deepEqual(events.map(x=>x[1]),['whatsapp_click','phone_click','whatsapp_enquiry_prepared']);
for(const event of events)assert.deepEqual(Object.keys(event[2]),['page_path']);
assert(!JSON.stringify(fresh.commands()).includes('PRIVATE_TEST_VALUE'));
fresh.storage.set(KEY,'declined');
fresh.listeners.get('click')({target:{closest:()=>({getAttribute:()=> 'tel:+233596531880'})}});
assert.equal(fresh.commands().filter(x=>x[0]==='event'&&x[1]!=='page_view').length,3);
fresh.navigate('/products');assert.equal(pageViews(fresh).length,1,'No route view after consent is removed');

const routes=harness();routes.navigate('/products');assert.equal(routes.commands().length,0);
routes.click('Allow analytics');assert.equal(pageViews(routes).length,1,'Only the current route is counted on consent');
routes.navigate('/quality');routes.render();routes.replayEffects();routes.navigate('/quality');
assert.equal(pageViews(routes).length,2,'The same route and effect replay must not add views');
routes.navigate('/products');
assert.deepEqual(pageViews(routes).map(x=>x[2].page_path),['/products','/quality','/products']);
for(const event of pageViews(routes)){
  assert.equal(event[2].page_location,'https://paakspurifiedwater.com'+event[2].page_path);
  assert.equal(event[2].page_referrer,'');assert.equal(event[2].send_to,ID);
  assert.deepEqual(Object.keys(event[2]).sort(),['page_location','page_path','page_referrer','page_title','send_to']);
}
assert(!JSON.stringify(routes.commands()).includes('PRIVATE_TEST_VALUE'),'Query strings and fragments must never be sent');
assert.equal(routes.commands().filter(x=>x[0]==='config').length,1,'Routes must not reconfigure automatic page views');
const reloaded=harness({stored:'accepted',path:'/products'});
assert.equal(pageViews(reloaded).length,1,'A reload with consent sends exactly one new view');
reloaded.window['ga-disable-'+ID]=true;reloaded.navigate('/quality');assert.equal(pageViews(reloaded).length,1);

const decline=harness();decline.click('Decline');
assert.equal(decline.storage.get(KEY),'declined');assert.equal(decline.scripts.length,0);assert.equal(decline.window.dataLayer,undefined);
assert.equal(harness({stored:'declined'}).scripts.length,0);
assert.equal(pageViews(harness({stored:'accepted'})).length,1);
assert.equal(harness({stored:'invalid'}).scripts.length,0);
for(const options of [{blocked:true},{writeBlocked:true}]){const h=harness(options);h.click('Allow analytics');assert.equal(h.scripts.length,0);}
for(const host of ['localhost','127.0.0.1','paaks-purified-water.emma-paakwesi.chatgpt.site','paakspurifiedwater.com.attacker.invalid']){
  const h=harness({host,stored:'accepted'});assert.equal(h.scripts.length,0);assert(!h.has('Allow analytics'));
}
assert.equal(harness({host:'www.paakspurifiedwater.com',stored:'accepted'}).scripts.length,1);
assert.equal(harness({id:'disabled',stored:'accepted'}).scripts.length,0);
const revoke=harness({stored:'accepted',path:'/privacy'});revoke.click('Change analytics preferences');
assert.equal(revoke.window['ga-disable-'+ID],true);assert.equal(revoke.storage.has(KEY),false);assert.equal(revoke.reloads,1);
revoke.navigate('/products');assert.equal(pageViews(revoke).length,1,'Withdrawal must stop route events immediately');
const failedRevoke=harness({stored:'accepted',path:'/privacy',writeBlocked:true});failedRevoke.click('Change analytics preferences');
assert.equal(failedRevoke.window['ga-disable-'+ID],true);assert.equal(failedRevoke.reloads,0,'Failed consent removal must not restart analytics');
console.log('Analytics checks passed: one sanitized page view on consent, reload and each route visit; no duplicates on rerender/effect replay; no pre-consent or withdrawn-consent views; field exclusion, host restriction, blocked storage and invalid forms. No requests sent.');
