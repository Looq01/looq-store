import direct from "./direct";
import sponsored from "./sponsored";
import google from "./google";
import thirdparty from "./thirdparty";

/** Provider interface: { id, label, canRun(cfg, consentOk, placement), render(slot, ctx) }. Add a provider = add one file here. */
export const providers = { direct, sponsored, google, thirdparty };
