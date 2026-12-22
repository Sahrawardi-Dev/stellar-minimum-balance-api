// The seller's routes, as an Express router: one free route (/health) and one paid route (POST /paid). Kept apart
// from server.mjs so the tests can run them against a stand-in facilitator, without a network.
// server.mjs creates the Express app and mounts this router. Not named app.mjs or index.mjs: hosts such as Vercel
// take app.*, index.* and server.* (also under src/) as the entrypoint, and the entrypoint must import express.
//
// The route answers 400 to a body without the four counts (trustlines, offers, signers, dataEntries). The payment middleware has verified the payment by then, and it
// does not settle it because the answer is 400 or above: that is the request wasit.config.json declares invalid
// (its `reject` case), which Wasit's check X402-11 sends to prove that a refused request is not charged.
// Note: @x402/express settles every answer below 400, redirects included. Refuse with 4xx or 5xx only.
import express from "express";
import { paymentMiddlewareFromConfig } from "@x402/express";
import { ExactStellarScheme } from "@x402/stellar/exact/server";

export const PRICE = "$0.01"; // keep it low: on mainnet the run pays it with your own funds
export const LIFETIME_SECONDS = 60; // how long a signed payment stays valid (maxTimeoutSeconds); X402-11 needs 30 to 300
export const ROUTE = "/paid";
// shortcut: base reserve is fixed at 0.5 XLM (testnet and mainnet since protocol 10); read it from the latest ledger if validators vote to change it.
const BASE_RESERVE_XLM = 0.5;
const MAX_SUBENTRIES = 1000;

export function createRoutes({ facilitatorClient, network, payTo }) {
  const router = express.Router();

  // Free: Wasit waits for this address before a run (service.ready in wasit.config.json).
  router.get("/health", (_req, res) => res.json({ ok: true, network }));

  router.use(
    paymentMiddlewareFromConfig(
      {
        [`POST ${ROUTE}`]: {
          accepts: { scheme: "exact", price: PRICE, network, payTo, maxTimeoutSeconds: LIFETIME_SECONDS },
        },
      },
      facilitatorClient,
      [{ network, server: new ExactStellarScheme() }],
    ),
  );

  // Paid: the minimum XLM balance a Stellar account needs for the entries it will hold.
  // Formula (Stellar docs, "Lumens > Minimum balance"): (2 + subentries + sponsoring - sponsored) x base reserve.
  router.post(ROUTE, express.json({ limit: "16kb" }), (req, res) => {
    const body = req.body ?? {};
    const isCount = (v) => Number.isSafeInteger(v) && v >= 0;
    const { trustlines, offers, signers, dataEntries, sponsoring = 0, sponsored = 0 } = body;
    if (![trustlines, offers, signers, dataEntries, sponsoring, sponsored].every(isCount)) {
      return res.status(400).json({
        error: "trustlines, offers, signers and dataEntries are required whole numbers >= 0 (sponsoring and sponsored are optional)",
      });
    }
    const subentries = trustlines + offers + signers + dataEntries;
    if (subentries > MAX_SUBENTRIES) {
      return res.status(400).json({ error: `an account holds at most ${MAX_SUBENTRIES} subentries (got ${subentries})` });
    }
    // The account itself counts as 2 reserves, so at most 2 + subentries can be sponsored by others.
    if (sponsored > 2 + subentries) {
      return res.status(400).json({ error: `sponsored can be at most 2 + subentries (${2 + subentries})` });
    }
    const reserves = 2 + subentries + sponsoring - sponsored;
    return res.json({
      subentries,
      reserves,
      baseReserveXlm: String(BASE_RESERVE_XLM),
      minimumBalanceXlm: String(reserves * BASE_RESERVE_XLM),
      formula: `(2 + ${subentries} + ${sponsoring} - ${sponsored}) x ${BASE_RESERVE_XLM} XLM`,
      network,
    });
  });

  // A body that is not JSON, or too large, gets a short JSON error (no stack trace). An error answer is never settled.
  router.use((error, _req, res, _next) => {
    const status = Number.isInteger(error?.status) && error.status >= 400 && error.status < 500 ? error.status : 500;
    res.status(status).json({ error: status === 500 ? "internal error" : "bad request" });
  });

  return router;
}
