const $=id=>document.getElementById(id),d=document.querySelector('dialog'),stage=$('stage')
let i=4,phone='',saved=JSON.parse(localStorage.relayOrders||'[]'),current=null,busy=false
const persist=()=>localStorage.relayOrders=JSON.stringify(saved)
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const mask=n=>'+91 •••••• '+n.slice(-4)
const amount=()=> '₹'+types[i][1]
const error=t=>$('error').textContent=t
function say(s,c=''){
 const div=document.createElement('div');div.className=c;div.textContent=s;$('chat').append(div);$('chat').scrollTop=$('chat').scrollHeight
}
function ask(t,p){say(t);const a=reply(p,t);say(a||'No automated reply · Staff can respond',a?'out':'note')}
function preview(p=profile(i)){
 $('brand').textContent=p.name;$('avatar').textContent=p.name[0]||'R';$('chat').replaceChildren();ask(p.trigger||types[i][3],p)
 document.querySelector('.head small').textContent=types[i][5]||'WhatsApp Business'
 $('msg').placeholder=p.trigger?'Try the trigger phrase':'Test a customer message'
 $('send').hidden=!current
 $('hint').textContent=current?'Practice only · No external actions':'Sample workflow · No external actions'
}
function step(n,content){
 document.querySelector('nav').innerHTML=['Automation','WhatsApp','Payment','Created'].map((s,j)=>'<span class="'+(j<=n?'active':'')+'"><b>'+(j<n?'✓':j+1)+'</b>'+s+'</span>').join('<i></i>')
 stage.innerHTML=content+'<div class=error role=alert id=error></div>';preview();window.scrollTo(0,0)
}
function start(){
 current=null
 if(i<4)i=4
 step(0,'<h1>What would you like to automate?</h1><p>Choose a business task to see a sample workflow.</p><label for=type>Automation type</label><select id=type>'+types.slice(4).map(([s],j)=>'<option value="'+(j+4)+'">'+s+'</option>').join('')+'</select><div class=summary id=desc></div><button class=main id=next>Continue to WhatsApp →</button><small>One-time sample pricing · No real charges</small>')
 $('type').value=i
 $('type').onchange=()=>{i=+$('type').value;$('desc').innerHTML='<div class=row><b>'+amount()+'</b><small>One-time setup</small></div><p>'+types[i][2]+'</p>';preview()}
 $('type').onchange();$('next').onclick=number
}
function number(){
 step(1,'<button class=back id=back>← Change automation</button><h1>Which number?</h1><p>Use your WhatsApp Business number or try the sample number.</p><div class="summary row"><b>'+types[i][0]+'</b>'+amount()+'</div><form id=number><label for=phone>WhatsApp number · India (+91)</label><input type=tel id=phone inputmode=tel required placeholder="10-digit mobile number" maxlength=20><button type=button class=back id=sample>Use sample number</button><button class=main>Open checkout →</button></form><small>Your browser saves only the last four digits. WhatsApp authorization is separate.</small>')
 $('back').onclick=start;$('phone').value=phone;$('sample').onclick=()=>{$('phone').value='98765 43210'}
 $('number').onsubmit=e=>{e.preventDefault();const s=$('phone').value.replace(/[\s()-]/g,'').replace(/^\+?91(?=\d{10}$)/,'');if(!/^[6-9]\d{9}$/.test(s))return error('Enter a valid 10-digit Indian mobile number.');phone=s;checkout()}
}
function checkout(){
 step(2,'<button class=back id=back>← Change number</button><h1>Review & pay</h1><div class=summary>'+types[i][0]+'<p>'+mask(phone)+'</p><div class=row><b>Total</b><b>'+amount()+'</b></div></div><button class=main id=open>Reopen checkout</button><small>Your automation is created only after a successful test payment.</small>')
 $('back').onclick=number;$('open').onclick=pay;pay()
}
function popup(html){$('modal').innerHTML=html;d.showModal()}
$('close').onclick=()=>d.close()
function pay(){
 if(busy)return
 if(window.gateway)return window.gateway(i,phone,complete,error)
 popup('<span class=tag>Simulated checkout</span><h2>'+amount()+'</h2><b>'+types[i][0]+'</b><p>'+mask(phone)+'</p><label for=method>Test payment method</label><select id=method><option>UPI</option><option>Card</option></select><p>No money moves. No banking details required.</p><button class=main id=pay>Simulate payment · '+amount()+'</button><button class=back id=fail>Simulate failed payment</button>')
 $('fail').onclick=()=>{d.close();error('Test payment failed. Nothing was created. Reopen checkout to retry.')}
 $('pay').onclick=()=>{if(!d.open)return;d.close();complete(crypto.randomUUID(),$('method').value)}
}
function complete(id,method){
 if(saved.some(o=>o.id===id))return
 saved.unshift({id,method,i,last:phone.slice(-4),p:profile(i)})
 persist();phone='';show(saved[0])
}
function show(o){
 current=o;i=o.i
 step(3,'<span class=tag>Test payment successful · '+amount()+'</span><h1 style="margin-top:16px">Automation created</h1><b>'+types[i][0]+'</b><p>'+mask(o.last)+' · '+esc(o.method)+' · Practice only</p><small>Edit your sample setup and test it in the preview. No accounts are connected.</small><form id=details>'+[['name','Business name'],['time','Opening hours'],['price','Services and prices'],['trigger','Trigger phrase or event'],['response',types[i][6]+' · {business} inserts your name']].filter(([k])=>k==='name'||o.p[k]).map(([k,t])=>{let key=k==='time'?'hours':k==='price'?'services':k;return '<label>'+t+'<textarea required maxlength=500 id="'+key+'">'+esc(o.p[key])+'</textarea></label>'}).join('')+'<button class=main>Save and preview</button></form><button id=again class=back>+ Create another automation</button>')
 $('details').onsubmit=e=>{e.preventDefault();for(let k of ['name','hours','services','trigger','response'])if($(k)&&!$(k).value.trim())return error('Complete all visible fields.');for(let k of ['name','hours','services','trigger','response'])if($(k))o.p[k]=$(k).value.trim();persist();preview(o.p);error('');$('msg').focus()}
 $('again').onclick=start
 if(window.manage && !o.p.trigger)window.manage(o)
}
$('send').onsubmit=e=>{e.preventDefault();if($('msg').value.trim())ask($('msg').value,current.p);$('msg').value=''}
$('list').onclick=()=>{
 popup('<h2>My automations</h2><p>'+(saved.length?'Saved in this browser.':'No completed test payments yet.')+'</p>')
 saved.forEach(o=>{const b=document.createElement('button');b.className='save';b.textContent=types[o.i][0]+' · '+mask(o.last)+' · '+o.p.name;b.onclick=()=>{d.close();phone='';show(o)};$('modal').append(b)})
}
start()
