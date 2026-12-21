'use client';
import { useEffect, useRef, useState, useId } from 'react';
import { X, MessageCircle } from 'lucide-react';

const localToday = () => { const date=new Date(); return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`; };

type Props = { open: boolean; onClose: () => void; notice?: string; initialProduct?: string };
function SupplyEstimate({bags, apply}:{bags:boolean;apply:(n:number)=>void}) {
  const [count,setCount]=useState('');
  const [rate,setRate]=useState('');
  const n=Number(count), factor=Number(rate);
  const valid=Number.isSafeInteger(n)&&n>0&&n<=100000&&factor>0&&factor<=10000&&
    (bags?Number.isInteger(factor):/^\d+(\.\d{1,2})?$/.test(rate));
  const total=valid?Math.ceil(n*Math.round(factor*100)/(bags?3000:1900)):0;
  return <details className="order-extra">
    <summary>{bags?'Estimate bags for an event':'Estimate 19L refills'}</summary>
    <p>{bags?'Choose your own allowance per guest. Each bag holds 30 sachets.':'Use your daily water consumption and the number of days between deliveries.'} Rounded up to whole {bags?'bags':'refills'}.</p>
    <div className="form-row">
      <label>{bags?'Guests':'Days'}<input type="text" inputMode="numeric" maxLength={6} value={count} onChange={e=>setCount(e.target.value.replace(/[^0-9]/g,''))}/></label>
      <label>{bags?'Sachets per guest':'Litres per day'}<input type="text" inputMode={bags?'numeric':'decimal'} maxLength={8} value={rate} onChange={e=>setRate(e.target.value.replace(',','.'))}/></label>
    </div>
    <p role="status">{total>10000?'Please split large quantities or contact our team.':total?total+(bags?' bags · '+total*30+' sachets':' refills · '+total*19+' litres'):count&&rate?'Enter positive values. Use whole numbers for days, guests and sachets.':''}</p>
    <button className="btn secondary" type="button" disabled={!total||total>10000} onClick={()=>apply(total)}>Use estimate</button>
  </details>
}

export default function OrderDialog({ open, onClose, notice, initialProduct }: Props) {
  const titleId = useId();
  const form = useRef<HTMLFormElement>(null);
  const [minimumDate, setMinimumDate] = useState('');
  const [prepared, setPrepared] = useState('');
  const [copyStatus, setCopyStatus] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const [product, setProduct] = useState(initialProduct || '19L dispenser refill');
  const [supplyProduct, setSupplyProduct] = useState('19L dispenser refills');
  const clearPrepared = () => { setPrepared(''); setCopyStatus(''); };
  const clearValidity = () => { form.current?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input,textarea').forEach(input => input.setCustomValidity('')); };
  useEffect(() => { clearValidity(); form.current?.querySelector('textarea')?.setCustomValidity(''); clearPrepared(); }, [product, supplyProduct]);
  useEffect(() => { if (open) { setMinimumDate(localToday()); form.current?.reset(); if (initialProduct && !notice && form.current) { const field = form.current.querySelector<HTMLSelectElement>('select[name="product"]'); if (field) field.value = initialProduct; } clearValidity(); clearPrepared(); setSupplyProduct('19L dispenser refills'); if (!notice && initialProduct) changeProduct(initialProduct); dialog.current?.scrollTo(0,0); } }, [open, notice, initialProduct]);
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);
  const partnership = product === 'Distributor partnership';
  const regular=product==='Regular delivery';
  const corporate=product==='Corporate supply';
  const quick=['19L dispenser refill','500ml sachet water (bags)','Empty 19L bottle enquiry'].includes(product);
  const bulk =regular ||  ['Corporate supply','Event water supply'].includes(product);
  const delivery = product === 'Delivery enquiry';
  const flexibleSupply = bulk || delivery;
  const mixedSupply = flexibleSupply && supplyProduct === 'Mixed supply';
  const referralEligible = !['Quality report request','Bottled water availability','Dispenser service enquiry','Distributor partnership'].includes(product);
  const cleaning = product === 'Dispenser machine cleaning';
  const informational = ['Quality report request','Bottled water availability','Dispenser service enquiry','Dispenser machine cleaning'].includes(product);
  const item=flexibleSupply?supplyProduct:product;
  const bags=item==='500ml sachet water (bags)';
  const [quantity,setQuantity]=useState('1');
  const changeProduct=(value:string)=>{
    setProduct(value);
    setQuantity('1');
    setSupplyProduct(value==='Event water supply'?'500ml sachet water (bags)':'19L dispenser refills');
  };
  return <dialog ref={dialog} className="order-dialog" onCancel={onClose} onClose={onClose} aria-labelledby={titleId} onClick={event => { const rect=event.currentTarget.getBoundingClientRect(); if(event.target===event.currentTarget && (event.clientX<rect.left || event.clientX>rect.right || event.clientY<rect.top || event.clientY>rect.bottom)) onClose(); }}>
    <button className="close" aria-label="Close dialog" onClick={onClose}><X /></button>
    {notice ? <><h2 id={titleId}>PAAKS information</h2><p>{notice}</p><button className="primary" onClick={onClose}>GOT IT</button></> : <>
      <p className="form-eyebrow">PURE. SAFE. TRUSTED.</p>
      <h2 id={titleId}>{partnership?'Let’s discuss a partnership':regular?'Plan regular deliveries':quick?'Quick water order':bulk?'Request a supply quote':informational?'Ask the PAAKS team':'Let’s arrange your water'}</h2>
      <p>We’ll confirm price and availability on WhatsApp. Sending an enquiry doesn’t book a delivery.</p>
      <form ref={form} onChange={clearPrepared} onSubmit={event => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const selectedDate=String(data.get('date')||'');
        const today=localToday(); setMinimumDate(today);
        if(selectedDate && selectedDate<today){const input=event.currentTarget.elements.namedItem('date') as HTMLInputElement; input.setCustomValidity('Choose today or a future date.'); input.reportValidity(); return;}
        for (const field of ['name','area','company','equipment']) { const input=event.currentTarget.elements.namedItem(field) as HTMLInputElement | null; if(input?.required && !input.value.trim()) { input.setCustomValidity('Please enter a value.'); input.reportValidity(); return; } } 
        const single=Number(data.get('quantity'))===1;
        const unit=bags?(single?'bag (30 × 500ml)':'bags (30 × 500ml)'):item.startsWith('Empty')?(single?'empty 19L bottle':'empty 19L bottles'):(single?'19L refill':'19L refills');
        const line=(key:string,label:string)=>{
          const value=String(data.get(key)||'').trim();
          return value?label+': '+(key==='referral'?value.toUpperCase():value):'';
        };
        const message=[
          'Hello PAAKS, please confirm pricing and availability.',
          'Enquiry: '+product, flexibleSupply?'Supply product: '+supplyProduct:'',
          data.get('quantity')?(regular?'Quantity per delivery: ':'Quantity: ')+data.get('quantity')+' '+unit:'',
          line('area','Location'),line('name','Name'),line('company','Business'),line('branches','Branches'),
          line('dispensers','Dispensers'),line('equipment','Equipment'),line('machines','Machines'),
          line('date','Preferred date'),line('frequency','Supply frequency'),line('referral','Referral code'),line('notes','Notes')
        ].filter(Boolean).join('\n');
        if(mixedSupply && !String(data.get('notes')||'').trim()){const notes=event.currentTarget.elements.namedItem('notes') as HTMLTextAreaElement;notes.setCustomValidity('Please specify the quantity for each product.');notes.reportValidity();return;}
        setPrepared(message);
        window.open(`https://wa.me/233596531880?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
      }}>
        {!quick&&<label>Your name<input name="name" onInput={event=>event.currentTarget.setCustomValidity('')} autoComplete="name" required maxLength={100} placeholder="Your full name" /></label>}
        <label>Enquiry type<select name="product" value={product} onChange={event => changeProduct(event.target.value)}><option>19L dispenser refill</option><option>500ml sachet water (bags)</option><option>Empty 19L bottle enquiry</option><option>Regular delivery</option><option>Delivery enquiry</option><option>Corporate supply</option><option>Event water supply</option><option>Dispenser machine cleaning</option><option>Dispenser service enquiry</option><option>Distributor partnership</option><option>Quality report request</option><option>Bottled water availability</option></select></label>
        {flexibleSupply&&<label>Supply product<select name="supplyProduct" value={supplyProduct} onChange={event=>{setSupplyProduct(event.target.value);setQuantity("1")}}><option>19L dispenser refills</option><option>500ml sachet water (bags)</option><option>Empty 19L bottles</option><option>Mixed supply</option></select></label>}
        {(partnership||bulk)&&<label>Business or organisation<input name="company" onInput={event=>event.currentTarget.setCustomValidity('')} autoComplete="organization" required={partnership||corporate} maxLength={150} placeholder="Business / organisation name"/></label>}
        {corporate&&<div className="form-row"><label>Branches (optional)<input type="number" name="branches" min="1" max="10000"/></label><label>Dispensers (optional)<input type="number" name="dispensers" min="0" max="10000"/></label></div>}
        {open&&(bags||item==='19L dispenser refill'||item==='19L dispenser refills')&&<SupplyEstimate key={product+item} bags={bags} apply={n=>{setQuantity(String(n));clearPrepared();form.current?.querySelector<HTMLInputElement>('input[name="quantity"]')?.focus()}}/>}
        <div className={!partnership&&!informational&&!mixedSupply?'form-row':'form-row single'}>{!partnership&&!informational&&!mixedSupply&&<label>{(product === '500ml sachet water (bags)' || flexibleSupply && supplyProduct === '500ml sachet water (bags)') ? 'Number of bags (30 sachets each)' : product === 'Empty 19L bottle enquiry' ? 'Number of empty bottles' : flexibleSupply && supplyProduct==='Empty 19L bottles' ? 'Number of empty bottles' : 'Number of 19L refills'}<input name="quantity" type="number" min="1" max="10000" step="1" value={quantity} onChange={e=>setQuantity(e.target.value)} required /></label>}<label>{partnership?'Business location':cleaning?'Cleaning location':informational?'Location (optional)':'Delivery area'}<input name="area" onInput={event=>event.currentTarget.setCustomValidity('')} autoComplete="address-level2" placeholder="e.g. Tamale" required={cleaning||!informational} maxLength={150}/></label></div>
        {cleaning&&<div className="form-row"><label>Dispenser type or model<input name="equipment" required maxLength={100} onInput={event=>event.currentTarget.setCustomValidity('')} placeholder="e.g. Standing hot/cold dispenser"/></label><label>Number of machines<input name="machines" type="number" min="1" max="1000" step="1" defaultValue="1" required/></label></div>}
        {bulk&&<div className="form-row"><label>Preferred date<input name="date" type="date" min={minimumDate || undefined} onInput={event=>event.currentTarget.setCustomValidity('')}/></label><label>Supply frequency<select name="frequency" key={product} defaultValue={regular?'Weekly':product==='Event water supply'?'One-off / event':'To be discussed'}>{!regular&&<option>One-off / event</option>}<option>Weekly</option><option>Fortnightly</option><option>Monthly</option><option>To be discussed</option></select></label></div>}
        {regular&&<small>Enter quantities per delivery. Your preferred start date and schedule are subject to confirmation.</small>}
        {quick&&<details className="order-extra" key={String(open)+product}><summary>Name, referral or delivery notes (optional)</summary>
          <label>Your name<input name="name" autoComplete="name" maxLength={100}/></label>
          <label>Referral code<input name="referral" maxLength={30} pattern="[A-Za-z0-9-]{3,30}"/></label>
          <label>Delivery notes<textarea name="notes" maxLength={500} rows={2}/></label></details>}
        {!quick&&<>{referralEligible&&<label>Referral code (optional)<input name="referral" maxLength={30} pattern="[A-Za-z0-9-]{3,30}" autoCapitalize="characters" spellCheck={false} placeholder="Your referrer’s code"/><small>Use a code issued by PAAKS. Our team checks eligibility before confirming your order.</small></label>}
        <label>{mixedSupply?'Quantities for each product':partnership?'Products, expected volume and business details':'Additional details'}<textarea name="notes" onInput={event=>event.currentTarget.setCustomValidity('')} required={mixedSupply} rows={2} maxLength={500} placeholder={mixedSupply?'e.g. 5 sachet bags, 3 dispenser refills and 2 empty bottles':product==='Quality report request'?'e.g. Product, report type or quality information needed':product==='Bottled water availability'?'e.g. Preferred bottle size and expected quantity':partnership?'e.g. Retail location, products of interest and expected volume':bulk?'e.g. Event date, supply quantities and venue':product==='Dispenser service enquiry'?'e.g. Dispenser model and service required':product==='Dispenser machine cleaning'?'e.g. Countertop dispenser, 2 machines, preferred cleaning date':product==='Empty 19L bottle enquiry'?'e.g. Dispenser model, cap requirements and delivery landmark':product==='500ml sachet water (bags)'?'e.g. 5 bags for a gathering, preferred date and delivery landmark':'e.g. Bottle exchange details, preferred date and delivery landmark'}/></label></>}
        <button type="submit" className="primary"><MessageCircle size={18}/> CONTINUE TO WHATSAPP</button>
        <small>Opens WhatsApp with your enquiry. Your message is sent only when you choose to send it there. <a href="/privacy" target="_blank" rel="noopener noreferrer">Privacy &amp; external services</a></small>
      </form>
      {prepared&&<div className="enquiry-fallback"><p role="status">Your enquiry is prepared. Send it in WhatsApp to contact PAAKS.</p><a className="btn" href={`https://wa.me/233596531880?text=${encodeURIComponent(prepared)}`} target="_blank" rel="noopener noreferrer">Open WhatsApp</a><button className="btn secondary" type="button" onClick={async()=>{try{await navigator.clipboard.writeText(prepared);setCopyStatus('Enquiry copied.');}catch{setCopyStatus('Select and copy the enquiry below.');}}}>Copy enquiry</button><label>Prepared enquiry<textarea readOnly value={prepared} rows={5}/></label><small role="status">{copyStatus}</small></div>}
    </>}
  </dialog>;
}
