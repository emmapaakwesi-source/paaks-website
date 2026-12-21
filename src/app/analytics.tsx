'use client';
import {useEffect,useRef,useState} from 'react';
import {usePathname} from 'next/navigation';

const ID=process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? 'G-LHG0RWV5QK';
const ENABLED=/^G-[A-Z0-9]+$/i.test(ID) && typeof window!=='undefined' &&
  ['paakspurifiedwater.com','www.paakspurifiedwater.com'].includes(window.location.hostname);
const KEY='paaks-analytics-consent-v1';
type Choice='accepted'|'declined'|null;
type SiteEvent='whatsapp_click'|'phone_click'|'whatsapp_enquiry_prepared';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args:unknown[])=>void;
  }
}

function stopAnalytics(){
  (window as unknown as Record<string,unknown>)['ga-disable-'+ID]=true;
  window.gtag?.('consent','update',{analytics_storage:'denied'});
}

function pageParameters(pathname:string){
  return {
    page_location:window.location.origin+pathname,
    page_path:pathname,
    page_title:document.title,
    page_referrer:''
  };
}

// Read only after consent. No raw URLs, campaign strings or conversation IDs go to GA.
function assistantAttribution(){
  const providers=new Map([
    ['chatgpt.com','chatgpt.com'],['chat.openai.com','chatgpt.com'],
    ['claude.ai','claude.ai'],['gemini.google.com','gemini.google.com'],
    ['copilot.microsoft.com','copilot.microsoft.com'],
    ['perplexity.ai','perplexity.ai'],['www.perplexity.ai','perplexity.ai']
  ]);
  try {
    const query=new URLSearchParams(window.location.search);
    const tag=query.get('utm_source')?.toLowerCase();
    const host=document.referrer ? new URL(document.referrer).hostname : '';
    const source=providers.get(tag || host);
    if(source && (!query.has('utm_medium') || query.get('utm_medium')==='referral')){
      return {campaign_source:source,campaign_medium:'referral'};
    }
  }catch{/* Unrecognised referrals remain unlabelled. */}
  return {};
}

function startAnalytics(){
  if(!ENABLED || typeof window==='undefined' || document.getElementById('paaks-ga4-tag')) return;
  window.dataLayer=window.dataLayer||[];
  window.gtag=function(){window.dataLayer?.push(arguments);};
  window.gtag('consent','default',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
  window.gtag('js',new Date());
  window.gtag('consent','update',{analytics_storage:'granted'});
  window.gtag('set',pageParameters(window.location.pathname));
  window.gtag('config',ID,{
    ...assistantAttribution(),
    // Page views are owned by the consent/route effect below. GA4's separate
    // enhanced-measurement history page views must also be switched off.
    send_page_view:false,
    allow_google_signals:false,
    allow_ad_personalization_signals:false
  });
  const script=document.createElement('script');
  script.id='paaks-ga4-tag';
  script.async=true;
  script.src=`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ID)}`;
  document.head.appendChild(script);
}

export function trackSiteEvent(name:SiteEvent){
  if(!ENABLED || typeof window==='undefined') return;
  try {
    if(window.localStorage.getItem(KEY)!=='accepted') return;
    window.gtag?.('event',name,{page_path:window.location.pathname});
  }catch{/* Browsers with disabled storage should not block orders. */}
}

export default function Analytics(){
  const pathname=usePathname();
  const [choice,setChoice]=useState<Choice>(null);
  const [ready,setReady]=useState(false);
  const lastPageView=useRef<string|null>(null);
  useEffect(()=>{
    if(!ENABLED) return;
    try {
      const stored=window.localStorage.getItem(KEY);
      if(stored==='accepted' || stored==='declined'){
        setChoice(stored);
        if(stored==='accepted') startAnalytics();
      }
    }catch{/* Consent remains required when storage is unavailable. */}
    setReady(true);
  },[]);
  useEffect(()=>{
    if(!ENABLED || choice!=='accepted' || !pathname) return;
    try {
      if(window.localStorage.getItem(KEY)!=='accepted' ||
        (window as unknown as Record<string,unknown>)['ga-disable-'+ID]===true) return;
      startAnalytics();
      if(!window.gtag || lastPageView.current===pathname) return;
      // Suppress rerenders and Strict Mode effect replays, while still counting
      // A -> B -> A as three views. A full reload starts a new view.
      lastPageView.current=pathname;
      const page=pageParameters(pathname);
      window.gtag('set',page);
      window.gtag('event','page_view',{...page,send_to:ID});
    }catch{/* No tracking when consent storage is unavailable. */}
  },[choice,pathname]);
  useEffect(()=>{
    if(!ENABLED || choice!=='accepted') return;
    const click=(e:MouseEvent)=>{
      const a=(e.target as Element | null)?.closest('a[href]') as HTMLAnchorElement|null;
      if(!a) return;
      const href=a.getAttribute('href')||'';
      if(/^https:\/\/wa\.me\/233596531880(?:[/?#]|$)/i.test(href)) trackSiteEvent('whatsapp_click');
      if(/^tel:/i.test(href)) trackSiteEvent('phone_click');
    };
    const submit=(e:Event)=>{
      const form=e.target as HTMLFormElement|null;
      if(form?.closest('dialog.order-dialog') && form.matches(':valid')) trackSiteEvent('whatsapp_enquiry_prepared');
    };
    document.addEventListener('click',click);
    document.addEventListener('submit',submit);
    return ()=>{document.removeEventListener('click',click);document.removeEventListener('submit',submit);};
  },[choice]);
  if(!ENABLED || !ready) return null;
  const save=(next:Exclude<Choice,null>)=>{
    try{
      window.localStorage.setItem(KEY,next);
      if(window.localStorage.getItem(KEY)!==next) throw new Error('Consent unavailable');
    }catch{
      setChoice('declined');
      if(document.getElementById('paaks-ga4-tag')){
        stopAnalytics();
      }
      return;
    }
    if(next==='accepted'){setChoice(next);startAnalytics();}
    else {
      stopAnalytics();
      setChoice(next);
      if(document.getElementById('paaks-ga4-tag')) window.location.reload();
    }
  };
  return <>
    {choice===null && <aside aria-label="Optional website analytics" role="region" style={{position:'fixed',bottom:14,left:14,right:14,maxWidth:560,zIndex:1000,padding:'16px 20px',background:'#fff',color:'#0b2454',border:'1px solid #a9bed6',borderRadius:12,boxShadow:'0 8px 28px #0003',fontSize:14}}>
      <strong>Help us improve the PAAKS website</strong>
      <p style={{margin:'8px 0'}}>With your permission, we use Google Analytics to measure visits, recognised AI referral sources and clicks on our contact buttons. We do not send your order form details to analytics. <a href="/privacy">Privacy details</a>.</p>
      <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
        <button type="button" onClick={()=>save('accepted')} style={{padding:'9px 18px',background:'#124bdc',border:0,color:'#fff',borderRadius:8,cursor:'pointer'}}>Allow analytics</button>
        <button type="button" onClick={()=>save('declined')} style={{padding:'9px 18px',background:'#eef2f6',border:'1px solid #a9bed6',borderRadius:8,cursor:'pointer'}}>Decline</button>
      </div>
    </aside>}
    {pathname==='/privacy' && choice!==null && <div style={{margin:'12px 0'}}><button type="button" onClick={()=>{stopAnalytics();try{window.localStorage.removeItem(KEY);if(window.localStorage.getItem(KEY)!==null)throw new Error('Consent unavailable');}catch{setChoice('declined');return;}window.location.reload();}} style={{padding:'10px 16px',borderRadius:8,border:'1px solid #a9bed6',cursor:'pointer',background:'#fff',color:'#0b2454'}}>Change analytics preferences</button></div>}
  </>;
}
