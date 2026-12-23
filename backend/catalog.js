const rule = require("../public/rules");
const { parsePhoneNumberFromString } = require("libphonenumber-js/max");
const valid = (n) =>
  typeof n === "string" &&
  /^[1-9]\d{7,14}$/.test(n) &&
  (!n.startsWith("91") || /^91[6-9]\d{9}$/.test(n)) &&
  !!parsePhoneNumberFromString("+" + n)?.isValid();
const details = [
  [
    "Messaging",
    "WhatsApp Business · Read and send messages",
    "Instant FAQ replies|Staff handover",
    "hours|services|Pricing|FAQs|Reply language|Human handover",
  ],
  [
    "Messaging",
    "Voice provider · Receive calls",
    "Capture callbacks|Consistent scripts",
    "Call purpose|Preferred language|Voice preference|hours",
  ],
  [
    "Messaging",
    "Email · Read inbox and create drafts",
    "Triage enquiries|Draft responses",
    "Inbox|Tone",
  ],
  [
    "Sales",
    "CRM · Create contacts",
    "Qualify leads|Collect contact times",
    "Target audience|Qualification criteria",
  ],
  [
    "Service",
    "Help desk · Read and create tickets",
    "Collect order IDs|Route issues",
    "Support topics|Escalation contact",
  ],
  [
    "Service",
    "WhatsApp Business · Read and send messages",
    "Collect time preferences|Staff confirmation",
    "services|Working days|Time slots|Appointment duration|Staff availability",
  ],
  [
    "Sales",
    "CRM and email · Read quotes and draft emails",
    "Track open quotes|Prepare reminders",
    "Follow-up delay|Sales contact",
  ],
  [
    "Marketing",
    "Facebook or LinkedIn · Manage posts",
    "Plan posts|Reuse captions",
    "Channel|Publishing schedule",
  ],
  [
    "Custom",
    "Selected tools · Permissions after review",
    "Define a trigger|Preview the result",
    "Requirement|Expected action|Required integrations",
  ],
];
const names = [
  "WhatsApp AI",
  "AI Voice Calling",
  "Email",
  "Lead Generation",
  "Customer Support",
  "Appointment Booking",
  "Sales and Follow-up",
  "Social Media",
  "Custom AI",
];
const catalog = details.map(([group, permission, benefits, fields], j) => {
  const i = j + 4,
    [, price, description, example, , channel, response] = rule.types[i],
    p = rule.profile(i);
  const keys = [
    "name",
    ...fields.split("|"),
    ...(response ? ["trigger", "response"] : []),
  ];
  const samples = {
    Pricing: "₹450 onwards",
    FAQs: "Walk-ins welcome",
    "Reply language": "English",
    "Human handover": "Ask for staff",
    "Call purpose": "Return enquiries",
    "Preferred language": "English",
    "Voice preference": "Warm",
    Inbox: "hello@example.com",
    Tone: "Friendly",
    "Target audience": "Local customers",
    "Qualification criteria": "Requested a quote",
    "Support topics": "Orders",
    "Escalation contact": "Team lead",
    "Working days": "Tue – Sun",
    "Time slots": "10 am – 6 pm",
    "Appointment duration": "30 minutes",
    "Staff availability": "Two stylists",
    "Follow-up delay": "24 hours",
    "Sales contact": "Sales team",
    Channel: "LinkedIn",
    "Publishing schedule": "Monday morning",
    Requirement: "Share a catalogue",
    "Expected action": "Ask staff to send it",
    "Required integrations": "CRM",
  };
  const sample = Object.fromEntries(keys.map((k) => [k, p[k] || samples[k]]));
  return {
    i,
    name: names[j] + " Automation",
    price,
    description,
    example,
    channel,
    response: i === 12 ? "Example output" : i === 5 ? "Call script" : response,
    group,
    permission,
    benefits: benefits.split("|"),
    sample,
    keys,
  };
});
function profile(i, c) {
  return {
    ...rule.profile(
      i,
      c.name,
      c.hours,
      c.Pricing ? c.services + " · " + c.Pricing : c.services,
    ),
    trigger: c.trigger,
    response: c.response,
  };
}
module.exports = { catalog, valid, profile };
