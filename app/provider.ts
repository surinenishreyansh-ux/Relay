export function loadScript(src: string, key: string) {
  if ((window as any)[key]) return Promise.resolve();
  return new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = src;
    s.onload = () => resolve();
    s.onerror = () => reject(Error("Provider unavailable. Retry later."));
    document.head.append(s);
  });
}
export async function checkout(o: any) {
  await loadScript("https://checkout.razorpay.com/v1/checkout.js", "Razorpay");
  return new Promise<any>((resolve) => {
    const r = new (window as any).Razorpay({
      key: o.gatewayKey,
      order_id: o.id,
      amount: o.amount,
      currency: "INR",
      name: "Relay Test",
      description: o.description,
      modal: { ondismiss: () => resolve({ outcome: "Cancelled" }) },
      handler: (callback: any) => resolve({ callback }),
      retry: { enabled: false },
    });
    r.on("payment.failed", () => resolve({ outcome: "Failed" }));
    r.open();
  });
}
