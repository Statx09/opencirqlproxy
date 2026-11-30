import crypto from "crypto";
import { createClient } from "@supabase/supabase-js";

const SNAPSCAN_CODE = "e16H-xE6";
const PAYMENT_EXPIRY_MINUTES = 30;
const FOUNDING_100_ACTIVATION_AMOUNT = 49;

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const supabaseUrl = process.env.SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const anonKey = process.env.VITE_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !serviceRoleKey || !anonKey) {
      throw new Error("Payment service is not configured");
    }

    // Authenticate the signed-in user.
    const authorization = req.headers.authorization || "";
    const accessToken = authorization.match(/^Bearer\s+(.+)$/i)?.[1];

    if (!accessToken) {
      return res.status(401).json({
        error: "Authentication required",
      });
    }

    const authClient = createClient(supabaseUrl, anonKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false,
      },
    });

    const {
      data: { user },
      error: authError,
    } = await authClient.auth.getUser(accessToken);

    if (authError || !user) {
      return res.status(401).json({
        error: "Invalid or expired session",
      });
    }

    const purpose = req.body?.purpose ?? null;

    if (purpose !== null && purpose !== "founding_100_activation") {
      return res.status(400).json({
        error: "Invalid payment purpose",
      });
    }

    let amount;

    if (purpose === "founding_100_activation") {
      amount = FOUNDING_100_ACTIVATION_AMOUNT;
    } else {
      // Existing wallet top-up validation.
      const requestedAmount = req.body?.amount;

      if (
        typeof requestedAmount !== "number" ||
        !Number.isFinite(requestedAmount) ||
        requestedAmount < 1 ||
        requestedAmount > 500
      ) {
        return res.status(400).json({
          error: "Top-up amount must be between $1.00 and $500.00",
        });
      }

      if (
        Math.abs(requestedAmount * 100 - Math.round(requestedAmount * 100)) >
        0.000001
      ) {
        return res.status(400).json({
          error: "Top-up amount cannot have more than two decimal places",
        });
      }

      amount = Math.round(requestedAmount * 100) / 100;
    }

    const adminClient = createClient(
      supabaseUrl,
      serviceRoleKey,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
          detectSessionInUrl: false,
        },
      }
    );

    // Founding 100 eligibility checks.
    if (purpose === "founding_100_activation") {
      const { data: application, error: applicationError } =
        await adminClient
          .from("founding_100_applications")
          .select("application_status, x_verification_status")
          .eq("user_id", user.id)
          .maybeSingle();

      if (applicationError) {
        console.error("Founding 100 application lookup failed");
        throw new Error("Could not verify Founding 100 application");
      }

      if (
        !application ||
        application.application_status !== "approved" ||
        application.x_verification_status !== "verified"
      ) {
        return res.status(403).json({
          error: "Your Founding 100 application must be approved and X verification completed before activation.",
        });
      }

      const { data: existingApproval, error: approvalError } =
        await adminClient
          .from("founding_100_approvals")
          .select("slot_number")
          .eq("user_id", user.id)
          .maybeSingle();

      if (approvalError) {
        console.error("Founding 100 membership lookup failed");
        throw new Error("Could not verify Founding 100 membership");
      }

      if (existingApproval) {
        return res.status(409).json({
          error: "Your Founding 100 membership is already active.",
          slotNumber: existingApproval.slot_number,
        });
      }
    }

    // Retrieve the latest available USD/ZAR reference rate.
    const fxResponse = await fetch(
      "https://api.frankfurter.dev/v1/latest?base=USD&symbols=ZAR",
      {
        signal: AbortSignal.timeout(10000),
      }
    );

    if (!fxResponse.ok) {
      throw new Error("Exchange-rate service unavailable");
    }

    const fxData = await fxResponse.json();
    const exchangeRate = Number(fxData.rates?.ZAR);

    if (
      !Number.isFinite(exchangeRate) ||
      exchangeRate <= 0 ||
      !fxData.date
    ) {
      throw new Error("Invalid exchange-rate response");
    }

    const zarAmount = Math.round(amount * exchangeRate * 100) / 100;

    if (!Number.isFinite(zarAmount) || zarAmount <= 0) {
      throw new Error("Invalid converted amount");
    }

    // Generate a unique reference and expiry.
    const reference = `upcall-${crypto.randomUUID()}`;

    const expiresAt = new Date(
      Date.now() + PAYMENT_EXPIRY_MINUTES * 60 * 1000
    ).toISOString();

    const metadata = {
      fx_source: "Frankfurter",
      fx_date: fxData.date,
      ...(purpose === "founding_100_activation"
        ? { purpose: "founding_100_activation" }
        : {}),
    };

    // Create the pending payment.
    const { error: insertError } = await adminClient
      .from("snapscan_payments")
      .insert({
        user_id: user.id,
        reference,
        usd_amount: amount,
        zar_amount: zarAmount,
        exchange_rate: exchangeRate,
        wallet_currency: "USD",
        charge_currency: "ZAR",
        status: "pending",
        expires_at: expiresAt,
        metadata,
      });

    if (insertError) {
      if (
        purpose === "founding_100_activation" &&
        insertError.code === "23505"
      ) {
        return res.status(409).json({
          error: "You already have a pending Founding 100 activation payment.",
        });
      }

      console.error("SnapScan payment record creation failed");
      throw new Error("Could not create payment record");
    }

    // Generate the SnapScan payment URL.
    const paymentUrl =
      `https://pos.snapscan.io/qr/${SNAPSCAN_CODE}` +
      `?id=${encodeURIComponent(reference)}` +
      `&amount=${Math.round(zarAmount * 100)}` +
      `&strict=true`;

    return res.status(200).json({
      paymentUrl,
      reference,
      usdAmount: amount,
      zarAmount,
      exchangeRate,
      fxDate: fxData.date,
      expiresAt,
      ...(purpose === "founding_100_activation"
        ? { purpose: "founding_100_activation" }
        : {}),
    });
  } catch (error) {
    console.error(
      "SnapScan payment creation error:",
      error.message
    );

    return res.status(500).json({
      error: "Unable to create payment. Please try again.",
    });
  }
}