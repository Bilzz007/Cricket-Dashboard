"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AppConfig,
  getSessionUser,
  loadConfig,
  requestOtp,
  verifyOtp,
} from "@/lib/data";
import { DIAL_CODES, isPlausiblePhone, toE164 } from "@/lib/phone";
import { Banner, Button, ErrorText, Field, Input, Select, Shell } from "@/components/ui";

export default function SignInPage() {
  const router = useRouter();
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [dial, setDial] = useState("+92");
  const [national, setNational] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [e164, setE164] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [localHint, setLocalHint] = useState(false);

  useEffect(() => {
    loadConfig()
      .then(async (cfg) => {
        setConfig(cfg);
        const session = await getSessionUser(cfg);
        if (session) router.replace("/");
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Could not load app config");
      });
  }, [router]);

  async function sendCode(e: FormEvent) {
    e.preventDefault();
    if (!config) return;
    setError(null);
    const phone = toE164(dial, national);
    if (!isPlausiblePhone(phone)) {
      setError("Enter a valid mobile number.");
      return;
    }
    setBusy(true);
    try {
      const result = await requestOtp(config, phone);
      setE164(phone);
      setStep("otp");
      setLocalHint(!!result.local);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send code");
    } finally {
      setBusy(false);
    }
  }

  async function confirmCode(e: FormEvent) {
    e.preventDefault();
    if (!config) return;
    setError(null);
    setBusy(true);
    try {
      const token = config.mode === "local" ? code || "000000" : code;
      await verifyOtp(config, e164, token);
      router.replace("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid code");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Shell title="Family Tree">
      {config?.mode === "local" && (
        <Banner>
          Local mode (Supabase secrets not set yet). Use any Pakistan mobile
          number; on the next step enter any 6 digits (or leave blank).
        </Banner>
      )}

      {step === "phone" ? (
        <form onSubmit={sendCode} className="space-y-4">
          <p className="text-sm text-[var(--muted)]">
            Sign in with your phone. Default country is Pakistan; you can change it.
          </p>
          <Field label="Country">
            <Select value={dial} onChange={(e) => setDial(e.target.value)}>
              {DIAL_CODES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Mobile number">
            <Input
              inputMode="tel"
              autoComplete="tel-national"
              placeholder={dial === "+92" ? "3XX XXXXXXX" : "Mobile number"}
              value={national}
              onChange={(e) => setNational(e.target.value)}
              required
            />
          </Field>
          <ErrorText>{error}</ErrorText>
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? "Sending…" : "Send code"}
          </Button>
        </form>
      ) : (
        <form onSubmit={confirmCode} className="space-y-4">
          <p className="text-sm text-[var(--muted)]">
            Code sent to <span className="font-medium text-[var(--ink)]">{e164}</span>
            {localHint ? " (local mode — any 6 digits works)" : ""}.
          </p>
          <Field label="One-time code">
            <Input
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="6-digit code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              maxLength={8}
            />
          </Field>
          <ErrorText>{error}</ErrorText>
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? "Checking…" : "Verify & continue"}
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="w-full"
            onClick={() => {
              setStep("phone");
              setCode("");
              setError(null);
            }}
          >
            Use a different number
          </Button>
        </form>
      )}
    </Shell>
  );
}
