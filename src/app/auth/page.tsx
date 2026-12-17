"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Leaf,
  Mail,
  MapPin,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react";
import { useEcoLoop } from "@/lib/ecoloopStore";
import { Badge, Button, Card } from "@/components/ui/Primitives";

function computeInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "EC";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function AuthPage() {
  const router = useRouter();
  const { state, updateUser, authenticateSession, showToast } = useEcoLoop();

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [name, setName] = useState(state.user.name || "Aarav Mehta");
  const [email, setEmail] = useState(
    state.user.email || "aarav.mehta@ecoloop.demo"
  );
  const [neighborhood, setNeighborhood] = useState(
    state.user.neighborhood || "Greenwood Enclave, Sector 4"
  );
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    const trimmedName = name.trim() || "EcoLoop Resident";
    const trimmedNeighborhood =
      neighborhood.trim() || "Greenwood Enclave, Sector 4";

    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setError("Please enter a valid demo email address.");
      return;
    }

    setError(null);
    const ok = await authenticateSession({
      action: mode === "signup" ? "signup" : "login",
      name: trimmedName,
      email: trimmedEmail,
      neighborhood: trimmedNeighborhood,
    });
    if (!ok) {
      updateUser({
        name: trimmedName,
        email: trimmedEmail,
        neighborhood: trimmedNeighborhood,
        avatarInitials: computeInitials(trimmedName),
        isAuthenticated: true,
      });
    }

    if (mode === "signup") {
      showToast("Account created & session saved! Customize your neighborhood next.");
      router.push("/onboarding");
    } else {
      showToast(`Signed in as ${trimmedName}.`);
      router.push("/dashboard");
    }
  };

  const handleDemoResident = async () => {
    const ok = await authenticateSession({ action: "demo" });
    if (!ok) {
      updateUser({
        name: "Aarav Mehta",
        email: "aarav.mehta@ecoloop.demo",
        neighborhood: "Greenwood Enclave, Sector 4",
        avatarInitials: "AM",
        isAuthenticated: true,
        onboarded: true,
      });
    }
    showToast("Signed in as Demo Resident Aarav Mehta.");
    router.push("/dashboard");
  };

  return (
    <div className="min-h-screen bg-[#F7F7F2] text-[#1C2420] flex flex-col justify-between px-4 py-8 sm:py-12">
      <div className="mx-auto w-full max-w-md">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5C6B63] hover:text-[#1B4332] transition-colors mb-6"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to EcoLoop Home
        </Link>

        <Card padding="lg" className="shadow-[0_14px_40px_-20px_rgba(27,67,50,0.18)]">
          {/* Brand Header & Simulated Auth Badge */}
          <div className="flex items-start justify-between gap-3 mb-6">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1B4332] text-white">
                <Leaf className="h-5 w-5 text-[#D8F3DC]" />
              </div>
              <div>
                <h1 className="text-xl font-extrabold tracking-[-0.025em] text-[#1C2420]">
                  Welcome to EcoLoop
                </h1>
                <p className="text-xs text-[#5C6B63]">
                  Hyperlocal sorting & neighborhood reuse
                </p>
              </div>
            </div>
            <Badge variant="amber">
              <ShieldCheck className="h-3 w-3" />
              Simulated Auth
            </Badge>
          </div>

          {/* One-Click Demo Resident Shortcut */}
          <div className="mb-6 rounded-2xl border border-[#40916C]/30 bg-[#D8F3DC]/45 p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-[#1B4332]">
              <Sparkles className="h-3.5 w-3.5 text-[#40916C]" />
              Fastest Expo Demo Path
            </div>
            <p className="text-xs text-[#5C6B63] leading-relaxed">
              Jump straight into the pre-populated neighborhood workspace as
              Aarav Mehta in Greenwood Enclave.
            </p>
            <Button
              variant="primary"
              size="md"
              fullWidth
              onClick={handleDemoResident}
            >
              Continue as Demo Resident (Aarav)
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>

          {/* Sign In / Create Account Tabs */}
          <div
            role="tablist"
            aria-label="Authentication mode"
            className="grid grid-cols-2 rounded-xl bg-[#F7F7F2] border border-[#E5E8E2] p-1 mb-5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "signin"}
              onClick={() => {
                setMode("signin");
                setError(null);
              }}
              className={`rounded-lg py-2 text-xs font-semibold transition-all cursor-pointer ${
                mode === "signin"
                  ? "bg-white text-[#1B4332] shadow-xs"
                  : "text-[#5C6B63] hover:text-[#1C2420]"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "signup"}
              onClick={() => {
                setMode("signup");
                setError(null);
              }}
              className={`rounded-lg py-2 text-xs font-semibold transition-all cursor-pointer ${
                mode === "signup"
                  ? "bg-white text-[#1B4332] shadow-xs"
                  : "text-[#5C6B63] hover:text-[#1C2420]"
              }`}
            >
              Create Account
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="auth-name"
                className="block text-xs font-semibold text-[#1C2420] mb-1.5"
              >
                Full Name
              </label>
              <div className="relative">
                <User className="h-4 w-4 text-[#5C6B63] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Aarav Mehta"
                  className="w-full rounded-xl border border-[#E5E8E2] bg-white pl-10 pr-3.5 py-2.5 text-sm text-[#1C2420] placeholder:text-[#5C6B63]/60 focus:border-[#40916C] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="auth-email"
                className="block text-xs font-semibold text-[#1C2420] mb-1.5"
              >
                Email Address
              </label>
              <div className="relative">
                <Mail className="h-4 w-4 text-[#5C6B63] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="resident@ecoloop.demo"
                  className="w-full rounded-xl border border-[#E5E8E2] bg-white pl-10 pr-3.5 py-2.5 text-sm text-[#1C2420] placeholder:text-[#5C6B63]/60 focus:border-[#40916C] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="auth-neighborhood"
                className="block text-xs font-semibold text-[#1C2420] mb-1.5"
              >
                Neighborhood / Campus Block
              </label>
              <div className="relative">
                <MapPin className="h-4 w-4 text-[#5C6B63] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-neighborhood"
                  type="text"
                  value={neighborhood}
                  onChange={(e) => setNeighborhood(e.target.value)}
                  placeholder="Greenwood Enclave, Sector 4"
                  className="w-full rounded-xl border border-[#E5E8E2] bg-white pl-10 pr-3.5 py-2.5 text-sm text-[#1C2420] placeholder:text-[#5C6B63]/60 focus:border-[#40916C] focus:outline-none"
                />
              </div>
            </div>

            {error && (
              <p className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                {error}
              </p>
            )}

            <Button type="submit" variant="outline" size="lg" fullWidth>
              Continue
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          <p className="mt-5 text-[11px] text-center text-[#5C6B63] leading-relaxed">
            This Expo prototype stores your simulated session locally in your
            browser—no real credentials or server login are transmitted.
          </p>
        </Card>
      </div>
    </div>
  );
}
