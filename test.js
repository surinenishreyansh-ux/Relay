const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto')
const build=require('./server'),reply=require('./public/rules')
const profile={name:'Demo',hours:'9-5',services:'Trim ₹200',time:true,price:true,booking:true,on:true}
for(const [text,expected] of [['hours','9-5'],['price','Trim ₹200'],['urgent appointment',''],['human',''],['hello','Hi! Welcome to Demo. How can we help?']])test(text,()=>assert.equal(reply(profile,text),expected))
test('offline Meta integration',async t=>{
 const env={RAZORPAY_KEY_ID:'rzp_test_sample',RAZORPAY_KEY_SECRET:'example',APP_ID:'12',APP_SECRET:'secret',CONFIG_ID:'3',VERIFY_TOKEN:'test',ADMIN_PASSWORD:'0123456789abcdef',ORIGIN:'https://demo.example'}
 const sends=[],number='919999999999'
 const app=build(env,async (url,options)=>{
  if(url.endsWith('/orders'))return Response.json({id:'order_1'})
  if(url.endsWith('/payments/pay_1'))return Response.json({id:'pay_1',order_id:'order_1',currency:'INR',amount:79900,amount_refunded:0,status:'captured'})
  if(url.endsWith('/messages'))sends.push(JSON.parse(options.body))
  return Response.json(url.includes('oauth/')?{access_token:'fake'}:url.includes('phone_numbers')?{data:[{id:'11',display_phone_number:number,is_on_biz_app:true,platform_type:'CLOUD_API'}]}:{success:true})
 })
 await new Promise(resolve=>app.listen(0,'127.0.0.1',resolve))
 t.after(()=>app.close())
 const base='http://127.0.0.1:'+app.address().port
 const post=async(path,data)=> (await fetch(base+path,{method:'POST',headers:{authorization:'Basic '+Buffer.from('owner:'+env.ADMIN_PASSWORD).toString('base64'),origin:env.ORIGIN,'content-type':'application/json'},body:JSON.stringify(data)})).status
 assert.equal((await fetch(base+'/config')).status,401)
 assert.equal(await (await fetch(base+'/webhook?hub.mode=subscribe&hub.verify_token=test&hub.challenge=123')).text(),'123')
 const link={number,code:'abc',phone_number_id:'11',waba_id:'22'}
 assert.equal(await post('/link',{...link,number:'910000000000'}),400)
 assert.equal(await post('/link',link),200)
 async function hook(id,phone='11',bad=false){
  const body=JSON.stringify({object:'whatsapp_business_account',entry:[{id:'22',changes:[{field:'messages',value:{metadata:{phone_number_id:phone},messages:[{id,timestamp:Date.now()/1000,from:'919888888888',type:'text',text:{body:'hours'}}]}}]}]})
  const sig='sha256='+crypto.createHmac('sha256',env.APP_SECRET).update(body).digest('hex')
  return (await fetch(base+'/webhook',{method:'POST',headers:{'x-hub-signature-256':bad?'bad':sig},body})).status
 }
 await hook('paused')
 assert.equal(await post('/activate',{number,profile}),400)
 assert.equal(await post('/order',{i:3,phone:number.slice(2)}),200)
 const signature=crypto.createHmac('sha256','example').update('order_1|pay_1').digest('hex')
 assert.equal(await post('/verify',{razorpay_order_id:'order_1',razorpay_payment_id:'pay_1',razorpay_signature:signature}),200)
 assert.equal(await post('/activate',{number,profile,order:'order_1'}),200)
 assert.equal(await hook('a','11',true),403)
 await hook('wrong','12')
 assert.equal(sends.length,0)
 assert.equal(await hook('a'),200)
 await hook('a')
 assert.equal(sends.length,1)
 assert.equal(sends[0].text.body,'9-5')
 assert.equal(await post('/pause',{}),200)
 await hook('b')
 assert.equal(sends.length,1)
})
test('Razorpay test order checks and package binding',async()=>{
 const env={RAZORPAY_KEY_ID:'rzp_test_example',RAZORPAY_KEY_SECRET:'example'}
 const pay=require('./payment')
 assert.throws(()=>pay({...env,RAZORPAY_KEY_ID:'rzp_live_example'}))
 let amount=1,status='authorized'
 const r=pay(env,async url=>Response.json(url.endsWith('orders')?{id:'order_12'}:{id:'pay_1',order_id:'order_12',currency:'INR',status,amount,amount_refunded:0}))
 await assert.rejects(r.create({phone:'1234',i:0}))
 const order=await r.create({phone:'9876543210',i:1,amount:1})
 assert.equal(order.amount,29900)
 const sig=crypto.createHmac('sha256','example').update('order_12|pay_1').digest('hex')
 const cb={razorpay_order_id:order.id,razorpay_payment_id:'pay_1',razorpay_signature:sig}
 await assert.rejects(r.verify({...cb,razorpay_signature:'0'.repeat(64)}))
 await assert.rejects(r.verify(cb))
 status='captured'
 await assert.rejects(r.verify(cb))
 assert.throws(()=>r.provision(order.id,'919876543210',profile))
 amount=29900
 assert.deepEqual(await r.verify(cb),await r.verify(cb))
 assert.throws(()=>r.provision(order.id,'919876543211',profile))
 const p=r.provision(order.id,'919876543210',profile)
 assert.equal(p.time,false)
 assert.equal(p.price,true)
 assert.equal(p.booking,false)
})
test('nine catalog choices with distinct working previews',()=>{
 const catalog=reply.types.slice(4)
 assert.equal(catalog.length,9)
 const results=new Set()
 for(const [j,t] of catalog.entries()){
  const p=reply.profile(j+4)
  const a=reply(p,t[3])
  assert.ok(a,t[0])
  results.add(a)
  if(p.trigger){
   p.trigger='demo event';p.response='Hello from {business}'
   assert.equal(reply(p,'DEMO EVENT'),'Hello from Olive Salon')
   assert.equal(reply(p,'another event'),'')
  }
 }
 assert.equal(results.size,9)
})
