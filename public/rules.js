function reply(p,t){
 const s=t.trim().toLowerCase()
 if(!p.on)return ''
 if(/\b(person|human|staff|owner|agent|stop|unsubscribe|cancel|refund|complaint|urgent|doctor|medicine|reschedule)\b/.test(s))return ''
 if(p.trigger)return s.includes(p.trigger.trim().toLowerCase())?p.response.replaceAll('{business}',()=>p.name):''
 let a=[]
 if(p.time&&/\b(hours?|timings?|open|close|closed|when|timing|closing|sunday|weekend)\b/.test(s))a.push(p.hours)
 if(p.price&&/\b(price[s]?|cost|charge[s]?|how much|services?|rates?|menu|fees?|haircut)\b/.test(s))a.push(p.services)
 if(p.booking&&/\b(book|appointment|slot|reserve|booking|availability|available)\b/.test(s))a.push("Please send your preferred service, day and time. Our team will confirm availability.")
 if(a.length)return a.join('\n\n')
 if(/^(hi|hello|hey|namaste)[!. ]*$/.test(s))return "Hi! Welcome to "+p.name+". How can we help?"
 return ''
}
if(typeof module!=='undefined')module.exports=reply
const types=[
 ['Appointment requests',499,'Ask customers for their service, preferred day and time. Your team confirms each slot.','Can I book an appointment?','booking'],
 ['Prices and services',299,'Send your price list when someone asks about services or costs.','How much is a haircut?','price'],
 ['Opening hours',199,'Answer questions about your opening and closing times.','Are you open on Sunday?','time'],
 ['Receptionist bundle',799,'Handle hours, prices and appointment requests in one conversation.','What are your hours and prices?','all'],
 ['WhatsApp AI automation',799,'Preview replies to questions about prices, opening hours and bookings.','What are your services and timings?','all','WhatsApp chat'],
 ['AI voice calling automation',999,'Try an incoming call script that offers a callback. This preview uses text.','Incoming call · I need a callback','voice','Call transcript','Callback script','Thanks for calling {business}. What time should our team call you back?'],
 ['Email automation',399,'Draft a reply when a new enquiry arrives in your inbox.','New enquiry · Can you share more details?','email','Email draft','Email reply','Subject: Your enquiry\n\nThanks for contacting {business}. Which service would you like to know more about?'],
 ['Lead generation automation',599,'Collect a prospective customer’s service needs and preferred contact time.','I am interested in your services.','lead','Lead intake','Qualification question','Thanks for your interest in {business}. Which service do you need, and when can we reach you?'],
 ['Customer support automation',499,'Collect issue details for your support team.','I need help with my order.','support','Support request','Support reply','{business} support here. Please describe the issue and share your order reference.'],
 ['Appointment booking automation',499,'Collect a preferred service, date and time. Staff confirm the appointment.','Can I book an appointment?','booking','Booking request'],
 ['Sales and follow-up automation',699,'Prepare a follow-up for a customer who requested a quote.','Quote follow-up due · 24 hours later','sales','Follow-up draft','Follow-up message','Hi from {business}! Do you have any questions about your quote?'],
 ['Social media automation',599,'Prepare a scheduled post for Facebook or LinkedIn.','Monday at 10 am · Prepare weekly post','social','Scheduled post draft','Post caption','This week at {business} — explore our services and message us to book a visit.'],
 ['Custom AI automation',899,'Choose a trigger phrase and write the response you want to test.','Send me the catalogue','custom','Custom workflow','Response','Thanks for asking! Our team at {business} will share the latest catalogue.']
]
function profile(i,name='Olive Salon',hours='Tue – Sun, 10 am to 8 pm. Closed Mondays.',services='Haircut ₹450 · Beard trim ₹200 · Hair spa from ₹900'){
 const k=types[i][4]
 return {...(types[i][7]?{trigger:types[i][3],response:types[i][7]}:{}),name,hours,services,time:k==='all'||k==='time',price:k==='all'||k==='price',booking:k==='all'||k==='booking',on:true}
}
if(typeof module!=='undefined')Object.assign(module.exports,{profile,types})
