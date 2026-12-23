const config=fetch('/config').then(r=>r.json())
async function api(path,data){
 const r=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
 if(!r.ok)throw Error('Server could not verify this request. Check test payment status and settings.')
 return r.json()
}
async function post(path,data){await api(path,data);location.reload()}
const remote=window.gateway=async (index,num,done,fail)=>{
 busy=true
 try{
  const c=await config
  if(!c.gateway){busy=false;delete window.gateway;pay();return}
  if(!window.Razorpay)await new Promise((resolve,reject)=>{
    const s=document.createElement('script');s.src='https://checkout.razorpay.com/v1/checkout.js';s.onload=resolve;s.onerror=()=>reject(Error('Checkout unavailable'));document.head.append(s)
  })
  const o=await api('/order',{i:index,phone:num})
  new Razorpay({key:o.key,order_id:o.id,amount:o.amount,currency:'INR',name:'Relay Test',description:o.description,
   modal:{ondismiss(){busy=false;fail('Checkout closed. No new automation created.')}},handler:async result=>{
    try{
     if(result.razorpay_order_id!==o.id)throw Error('Order mismatch')
     const v=await api('/verify',result)
     i=v.i;phone=v.last;done(v.id,'Razorpay test')
    }catch(e){fail(e.message)}finally{busy=false}
   }}).open()
 }catch(e){busy=false;fail(e.message)}
}
window.manage=async o=>{
 const c=await config
 if(!c.appId||current!==o)return;
 const div=document.createElement('div')
 div.innerHTML='<hr><small id="mode"></small><p id="info"></p><div id="actions"></div>'
 stage.append(div)
 const p=o.p
 const info=$('info'),actions=$('actions')
 function action(text,fn){
  const b=document.createElement('button');b.textContent=text;b.className='main'
  b.onclick=()=>{try{Promise.resolve(fn()).catch(e=>info.textContent=e.message)}catch(e){info.textContent=e.message}}
  actions.append(b)
 }
 if(c.number){
  $('mode').textContent=c.active?'Live replies':'Paused'
  $('connect').textContent='Manage WhatsApp'
  info.textContent='Connected to +'+c.number+'. Review all draft details before enabling automatic responses. This will reply to real customer messages.'
  if(c.active)action('Pause replies',()=>post('/pause',{}))
  action('Activate current draft',()=>{
   if(c.number.slice(-4)!==o.last)throw Error('Number mismatch');if(p.name==='Olive Salon')throw Error('Replace the sample business details first.')
   if(confirm('Use these details for real WhatsApp replies?\n'+[p.name,p.hours,p.services].join('\n')))return post('/activate',{profile:p,number:c.number,order:o.id})
  })
  return
 }
 info.textContent='Enter the existing WhatsApp Business number including country code. Approve the same number in Meta. Replies stay paused until you activate them.'
 const input=document.createElement('input');input.type='tel';input.placeholder='+91 …';input.setAttribute('aria-label','Business phone number');actions.append(input)
 const sdk=document.createElement('script');sdk.src='https://connect.facebook.net/en_US/sdk.js'
 sdk.onerror=()=>info.textContent='Meta sign-in unavailable. Refresh to retry.'
 sdk.onload=()=>{
  FB.init({appId:c.appId,version:c.version,xfbml:false,cookie:false})
  action('Continue with Meta',()=>{
   const number=input.value.replace(/\D/g,'')
   if(!/^\d{8,15}$/.test(number))throw Error('Include the country code.')
   let code,ids,done=false
   actions.hidden=true
   const timer=setTimeout(()=>end('Session expired. Refresh to retry.'),300000)
   function end(message){done=true;clearTimeout(timer);removeEventListener('message',event);info.textContent=message}
   function finish(){
    if(done||!ids||!code)return
    end('Checking your WhatsApp number…')
    post('/link',{number,code,waba_id:ids.waba_id,phone_number_id:ids.phone_number_id}).catch(e=>info.textContent=e.message+' Refresh to retry.')
   }
   function event(e){
    if(!['https://www.facebook.com','https://web.facebook.com','https://business.facebook.com'].includes(e.origin))return
    let x=e.data
    try{if(typeof x==='string')x=JSON.parse(x)}catch{return}
    if(x?.type!=='WA_EMBEDDED_SIGNUP')return
    if(x.event==='FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING'){ids=x.data;finish()}
    else if(['CANCEL','ERROR','FINISH'].includes(x.event))end('Existing-number connection not completed. Refresh to retry.')
   }
   addEventListener('message',event)
   FB.login(function(r){code=r.authResponse?.code;if(code)finish();else end('No authorization. Refresh to retry.')},
    {config_id:c.config,response_type:'code',override_default_response_type:true,extras:{setup:{},featureType:'whatsapp_business_app_onboarding',sessionInfoVersion:'3'}})
  })
 }
 document.head.append(sdk)
}
