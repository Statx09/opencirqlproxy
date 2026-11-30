
import crypto from "crypto";
import { createClient } from "@supabase/supabase-js";

export const config = {
  api: {
    bodyParser: false,
  },
};

const SNAPSCAN_API_BASE =
  "https://pos.snapscan.io/merchant/api/v1/payments/";

const SNAPSCAN_CODE = "e16H-xE6";
const MAX_BODY_SIZE = 1024 * 1024;

function readRawBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;

    req.on("data", (chunk) => {
      size += chunk.length;

      if (size > MAX_BODY_SIZE) {
        reject(new Error("Webhook body too large"));
        req.destroy();
        return;
      }

      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    });

    req.on("end", () => {
      resolve(Buffer.concat(chunks).toString("utf8"));
    });

    req.on("error", reject);
  });
}

function verifySignature(rawBody, authorization, authKey) {
  if (!authKey || !authorization || typeof authorization !== "string") {
    return false;
  }

  const expected = crypto
    .createHmac("sha256", authKey)
    .update(rawBody, "utf8")
    .digest("hex");

  const expectedHeader = `SnapScan signature=${expected}`;
  const received = Buffer.from(authorization, "utf8");
  const expectedBuffer = Buffer.from(expectedHeader, "utf8");

  if (received.length !== expectedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(received, expectedBuffer);
}

function getPayload(rawBody) {
  const params = new URLSearchParams(rawBody);
  const payload = params.get("payload");

  if (!payload) {
    throw new Error("Missing payment payload");
  }

  const payment = JSON.parse(payload);

  if (!payment || typeof payment !== "object" || Array.isArray(payment)) {
    throw new Error("Invalid payment payload");
  }

  return payment;
}

function createAdminClient() {
  const url = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error("Supabase service is not configured");
  }

  return createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
}

async function getVerifiedSnapScanPayment(paymentId) {
  const apiKey = process.env.SNAPSCAN_API_KEY;

  if (!apiKey) {
    throw new Error("SnapScan API is not configured");
  }

  const basicAuth = Buffer
    .from(`${apiKey}:`, "utf8")
    .toString("base64");

  const response = await fetch(
    `${SNAPSCAN_API_BASE}${encodeURIComponent(paymentId)}`,
    {
      method: "GET",
      headers: {
        Authorization: `Basic ${basicAuth}`,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(10000),
    }
  );

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    throw new Error("SnapScan payment verification unavailable");
  }

  const payment = await response.json();

  if (!payment || typeof payment !== "object" || Array.isArray(payment)) {
    throw new Error("Invalid SnapScan API response");
  }

  return payment;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      success: false,
      error: "Method not allowed",
    });
  }

  try {
    const authKey = process.env.SNAPSCAN_WEBHOOK_AUTH_KEY;

    if (!authKey) {
      console.error("SnapScan webhook authentication is not configured");

      return res.status(500).json({
        success: false,
        error: "Webhook authentication unavailable",
      });
    }

    const rawBody = await readRawBody(req);
    const authorization = req.headers.authorization;

    if (!verifySignature(rawBody, authorization, authKey)) {
      console.error("SnapScan webhook signature verification failed");

      return res.status(401).json({
        success: false,
        error: "Unauthorized",
      });
    }

    const notification = getPayload(rawBody);

    if (
      notification.id === undefined ||
      notification.id === null ||
      !/^\d+$/.test(String(notification.id))
    ) {
      return res.status(400).json({
        success: false,
        error: "Invalid payment ID",
      });
    }

    if (notification.status !== "completed") {
      return res.status(200).json({
        success: true,
        processed: false,
      });
    }

    if (notification.transactionType !== "payment") {
      return res.status(200).json({
        success: true,
        processed: false,
      });
    }

    const adminClient = createAdminClient();

    // Independently retrieve the payment from SnapScan.
    const payment = await getVerifiedSnapScanPayment(notification.id);

    if (!payment) {
      return res.status(200).json({
        success: true,
        processed: false,
      });
    }

    if (
      String(payment.id) !== String(notification.id) ||
      payment.status !== "completed" ||
      payment.transactionType !== "payment"
    ) {
      return res.status(200).json({
        success: true,
        processed: false,
      });
    }

    if (
      payment.snapCode !== SNAPSCAN_CODE ||
      notification.snapCode !== SNAPSCAN_CODE
    ) {
      return res.status(200).json({
        success: true,
        processed: false,
      });
    }

    if (
      !payment.merchantReference ||
      payment.merchantReference !== notification.merchantReference
    ) {
      return res.status(200).json({
        success: true,
        processed: false,
      });
    }

    const requiredAmount = Number(payment.requiredAmount);
    const totalAmount = Number(payment.totalAmount);

    if (
      !Number.isSafeInteger(requiredAmount) ||
      !Number.isSafeInteger(totalAmount) ||
      requiredAmount <= 0 ||
      totalAmount !== requiredAmount
    ) {
      return res.status(200).json({
        success: true,
        processed: false,
      });
    }

    const reference = payment.merchantReference;

    // Retrieve the original pending payment, including its trusted metadata.
    const {
      data: pendingPayment,
      error: lookupError,
    } = await adminClient
      .from("snapscan_payments")
      .select("reference, zar_amount, status, expires_at, metadata")
      .eq("reference", reference)
      .maybeSingle();

    if (lookupError) {
      throw new Error("Could not retrieve pending payment");
    }

    if (!pendingPayment) {
      return res.status(200).json({
        success: true,
        processed: false,
      });
    }

    // SnapScan amounts are in cents; the database stores ZAR.
    const expectedAmountCents = Math.round(
      Number(pendingPayment.zar_amount) * 100
    );

    if (
      !Number.isSafeInteger(expectedAmountCents) ||
      requiredAmount !== expectedAmountCents
    ) {
      return res.status(200).json({
        success: true,
        processed: false,
      });
    }

    // Build verified arguments only from the independently retrieved payment
    // and the original database payment record.
    const verifiedPayment = {
      p_reference: reference,
      p_snapscan_payment_id: String(payment.id),
      p_verified_amount_zar: pendingPayment.zar_amount,
      p_verified_currency: "ZAR",
      p_snapscan_status: payment.status,
      p_verified_success: true,
      p_verified_payload: {
        id: payment.id,
        status: payment.status,
        transactionType: payment.transactionType,
        requiredAmount: payment.requiredAmount,
        totalAmount: payment.totalAmount,
        merchantReference: payment.merchantReference,
        snapCode: payment.snapCode,
        date: payment.date,
      },
    };

    const paymentPurpose = pendingPayment.metadata?.purpose;

    // Founding 100 activation payments must never enter the wallet-credit path.
    if (paymentPurpose === "founding_100_activation") {
      const {
        data: result,
        error: activationError,
      } = await adminClient.rpc(
        "complete_founding_100_activation_payment",
        verifiedPayment
      );

      if (activationError || !result?.success) {
        console.error(
          "Founding 100 activation processing failed:",
          activationError?.message || "Activation RPC returned unsuccessful result"
        );

        throw new Error("Founding 100 activation processing failed");
      }

      console.log("Founding 100 activation processed:", {
        reference,
        slotNumber: result.slot_number,
        alreadyCompleted: result.already_completed,
      });

      return res.status(200).json({
        success: true,
        activated: true,
        slotNumber: result.slot_number ?? null,
        alreadyCompleted: result.already_completed ?? false,
      });
    }

    // Do not route an unexpected payment purpose into the wallet.
    if (paymentPurpose != null) {
      console.error("Unsupported SnapScan payment purpose:", paymentPurpose);

      return res.status(200).json({
        success: true,
        processed: false,
      });
    }

    // Existing wallet top-up path remains unchanged.
    const {
      data: result,
      error: creditError,
    } = await adminClient.rpc("complete_snapscan_payment", verifiedPayment);

    if (creditError || !result?.success) {
      console.error(
        "SnapScan wallet credit processing failed:",
        creditError?.message || "Wallet RPC returned unsuccessful result"
      );

      throw new Error("Wallet credit processing failed");
    }

    console.log("SnapScan wallet payment processed:", {
      reference,
      alreadyCompleted: result.already_completed,
    });

    return res.status(200).json({
      success: true,
      credited: true,
      alreadyCompleted: result.already_completed,
    });

  } catch (error) {
    console.error("SnapScan webhook processing failed:", error.message);

    return res.status(500).json({
      success: false,
      error: "Payment verification or processing failed",
    });
  }
}

