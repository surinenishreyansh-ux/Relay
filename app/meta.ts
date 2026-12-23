export function authorize(c: any): Promise<any> {
  const FB = (window as any).FB;
  FB.init({ appId: c.appId, version: c.version, xfbml: false, cookie: false });
  return new Promise((resolve, reject) => {
    let code: string,
      ids: any,
      done = false;

    const timer = setTimeout(
      () => end("Session expired. Refresh to retry."),
      300000,
    );
    function end(message: string) {
      done = true;
      clearTimeout(timer);
      removeEventListener("message", event);
      if (message) reject(Error(message));
    }
    function finish() {
      if (done || !ids || !code) return;
      end("");
      resolve({
        code,
        waba_id: ids.waba_id,
        phone_number_id: ids.phone_number_id,
      });
    }
    function event(e: MessageEvent) {
      if (
        ![
          "https://www.facebook.com",
          "https://web.facebook.com",
          "https://business.facebook.com",
        ].includes(e.origin)
      )
        return;
      let x = e.data;
      try {
        if (typeof x === "string") x = JSON.parse(x);
      } catch {
        return;
      }
      if (x?.type !== "WA_EMBEDDED_SIGNUP") return;
      if (x.event === "FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING") {
        ids = x.data;
        finish();
      } else if (["CANCEL", "ERROR", "FINISH"].includes(x.event))
        end("Existing-number connection not completed. Refresh to retry.");
    }
    addEventListener("message", event);
    FB.login(
      function (r: any) {
        code = r.authResponse?.code;
        if (code) finish();
        else end("No authorization. Refresh to retry.");
      },
      {
        config_id: c.config,
        response_type: "code",
        override_default_response_type: true,
        extras: {
          setup: {},
          featureType: "whatsapp_business_app_onboarding",
          sessionInfoVersion: "3",
        },
      },
    );
  });
}
