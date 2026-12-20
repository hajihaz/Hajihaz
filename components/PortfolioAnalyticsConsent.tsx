'use client';
import {useEffect,useRef,useState} from 'react';
import {Analytics} from '@vercel/analytics/next';
import {analyticsPrivacySignal,canSendPortfolioAnalytics,safePortfolioAnalyticsUrl} from '../lib/portfolio-analytics-policy';

// The provider must be enabled and its free-use/spend budget verified first.
const ENABLED=process.env.NEXT_PUBLIC_HAJIHAZ_ANALYTICS_ENABLED==='enabled';
const KEY='hajihaz-portfolio-analytics-consent-v1';
type Choice='yes'|'no'|'blocked'|null|undefined;
function privacySignal(){
 return {dnt:navigator.doNotTrack,gpc:(navigator as Navigator & {globalPrivacyControl?:boolean}).globalPrivacyControl};
}
function consentAllowed(){
 const {dnt,gpc}=privacySignal();
 return canSendPortfolioAnalytics(()=>localStorage.getItem(KEY),dnt,gpc);
}
/** Consent is never inferred from site use or a separate product's cookie. */
export default function PortfolioAnalyticsConsent(){
 const [choice,setChoice]=useState<Choice>(undefined);
 const [show,setShow]=useState(false);
 const active=useRef(false);
 useEffect(()=>{
  if(!ENABLED)return;
  const sync=()=>{
   const {dnt,gpc}=privacySignal();
   if(analyticsPrivacySignal(dnt,gpc)){active.current=false;setChoice('blocked');setShow(false);return;}
   try{
    const saved=localStorage.getItem(KEY);
    active.current=saved==='yes';
    setChoice(saved==='yes'||saved==='no'?saved:null);
   }catch{active.current=false;setChoice('no');setShow(false);}
  };
  sync();
  // Never open the optional panel automatically. Respect changes made in
  // another tab, including revocation while a provider script is active.
  const onStorage=(event:StorageEvent)=>{
   if(event.key===KEY||event.key===null){sync();setShow(false);}
  };
  window.addEventListener('storage',onStorage);
  window.addEventListener('pageshow',sync);
  return()=>{window.removeEventListener('storage',onStorage);window.removeEventListener('pageshow',sync);};
 },[]);
 function update(next:'yes'|'no'){
  const {dnt,gpc}=privacySignal();
  if(analyticsPrivacySignal(dnt,gpc)){active.current=false;setChoice('blocked');setShow(false);return;}
  const wasActive=choice==='yes';
  active.current=false;
  try{localStorage.setItem(KEY,next);}catch{try{localStorage.removeItem(KEY);}catch{/* blocked storage */}setChoice('no');setShow(false);return;}
  active.current=next==='yes';
  setChoice(next);setShow(false);
  if(next==='no'&&wasActive)window.location.reload(); // Remove previously initialized SDK listeners.
 }
 if(!ENABLED||choice===undefined||choice==='blocked')return null;
 return <>
   {choice==='yes'&&<Analytics beforeSend={event=>{
    if(!active.current||!consentAllowed())return null;
    const url=safePortfolioAnalyticsUrl(event.url,window.location.origin);
    return url?{...event,url}:null;
   }}/>}
   <aside className="portfolio-analytics-control" aria-label="Optional portfolio analytics">
    {show?<div role="group" aria-label="Portfolio visitor analytics permission">
      <strong>Optional site analytics</strong>
      <p>Allow optional page-visit measurement through Vercel Analytics? We restrict this to this portfolio's public home page and exclude forms, messages and private projects. Change your choice anytime.</p>
      <div className="portfolio-analytics-actions">
       <button type="button" onClick={()=>update('yes')}>Allow analytics</button>
       <button type="button" onClick={()=>update('no')}>No thanks</button>
       <button type="button" onClick={()=>setShow(false)}>Close</button>
      </div>
    </div>:<button type="button" className="portfolio-analytics-manage" onClick={()=>setShow(true)} aria-label="Change optional analytics consent">Privacy settings</button>}
   </aside>
 </>;
}
