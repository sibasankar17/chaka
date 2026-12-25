import "virtual:quiz";      // first: hands the chosen quiz over
import "./start";

// from the second visit on, the page opens without a signal
if (import.meta.env.PROD) navigator.serviceWorker?.register("sw.js").catch(() => {});
