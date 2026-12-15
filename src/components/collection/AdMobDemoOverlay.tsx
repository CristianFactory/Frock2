import {
  CheckCircle2,
  Coins,
  ShieldCheck,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AD_CONFIG } from "../../core/ads/adConfig";
import { getCollectionCopy } from "../../i18n/collectionCopy";
import { useTranslation } from "../../i18n/I18nProvider";

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `00:${String(s).padStart(2, "0")}`;
}

export function AdMobDemoOverlay({
  visible,
  adUnitId,
  rewardAmount,
  onRewardEarned,
  onDismissEarly,
  onCloseCompleted,
}: {
  visible: boolean;
  adUnitId: string;
  rewardAmount: number;
  onRewardEarned: () => void;
  onDismissEarly: () => void;
  onCloseCompleted: () => void;
}) {
  const { locale } = useTranslation();
  const copy = getCollectionCopy(locale);
  const totalSeconds = AD_CONFIG.webPreviewDurationSeconds;
  const totalMs = totalSeconds * 1000;

  const [elapsedMs, setElapsedMs] = useState<number>(0);
  const [completed, setCompleted] = useState<boolean>(false);
  const [confirmExitOpen, setConfirmExitOpen] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(true);

  const rewardFiredRef = useRef<boolean>(false);
  const onRewardEarnedRef = useRef(onRewardEarned);
  onRewardEarnedRef.current = onRewardEarned;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const elapsedRef = useRef<number>(0);
  elapsedRef.current = elapsedMs;

  // Reset state whenever visibility opens/closes
  useEffect(() => {
    if (!visible) {
      setElapsedMs(0);
      setCompleted(false);
      setConfirmExitOpen(false);
      rewardFiredRef.current = false;
      return;
    }
    setElapsedMs(0);
    setCompleted(false);
    setConfirmExitOpen(false);
    rewardFiredRef.current = false;
  }, [visible, totalMs]);

  // Smooth playback clock (pauses if early-exit confirmation is open)
  useEffect(() => {
    if (!visible || completed || confirmExitOpen) return;

    let lastTs = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const delta = Math.max(0, now - lastTs);
      lastTs = now;

      const nextElapsed = Math.min(totalMs, elapsedRef.current + delta);
      elapsedRef.current = nextElapsed;
      setElapsedMs(nextElapsed);

      if (nextElapsed >= totalMs) {
        setCompleted(true);
        if (!rewardFiredRef.current) {
          rewardFiredRef.current = true;
          onRewardEarnedRef.current();
        }
        return;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [visible, completed, confirmExitOpen, totalMs]);

  // Render live animated commercial video frames onto the HTML5 <canvas> stage
  useEffect(() => {
    if (!visible) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    const t = Math.min(1, elapsedMs / Math.max(1, totalMs));

    // Sky / backdrop gradient shifts smoothly across the 5-second spot
    const skyGrad = ctx.createLinearGradient(0, 0, width, height);
    if (completed) {
      skyGrad.addColorStop(0, "#133D2E");
      skyGrad.addColorStop(1, "#276B52");
    } else {
      skyGrad.addColorStop(0, "#102A22");
      skyGrad.addColorStop(0.55, "#1C493A");
      skyGrad.addColorStop(1, "#0E211A");
    }
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, height);

    // Animated diagonal ambient light beams
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const sweep = ((t * 1.4 + i * 0.25) % 1.2) - 0.1;
      const beamX = sweep * (width + 160) - 80;
      const beamGrad = ctx.createLinearGradient(beamX, 0, beamX + 110, height);
      beamGrad.addColorStop(0, "rgba(244, 197, 66, 0.0)");
      beamGrad.addColorStop(0.5, "rgba(244, 197, 66, 0.08)");
      beamGrad.addColorStop(1, "rgba(244, 197, 66, 0.0)");
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(beamX, 0);
      ctx.lineTo(beamX + 100, 0);
      ctx.lineTo(beamX - 40, height);
      ctx.lineTo(beamX - 140, height);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Rolling stylized hills at bottom
    ctx.fillStyle = "rgba(66, 184, 131, 0.18)";
    ctx.beginPath();
    ctx.moveTo(0, height * 0.78);
    for (let x = 0; x <= width; x += 24) {
      const y =
        height * 0.76 +
        Math.sin((x / width) * Math.PI * 2 + t * Math.PI * 2) * 14;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();

    // Orbiting particles
    for (let i = 0; i < 10; i++) {
      const angle = (i / 10) * Math.PI * 2 + t * Math.PI * 2.5;
      const radiusX = 115 + (i % 3) * 28;
      const radiusY = 62 + (i % 2) * 18;
      const px = width / 2 + Math.cos(angle) * radiusX;
      const py = height * 0.45 + Math.sin(angle) * radiusY;
      const r = 3 + (i % 3) * 1.5;
      ctx.fillStyle =
        i % 2 === 0 ? "rgba(244, 197, 66, 0.65)" : "rgba(123, 241, 184, 0.55)";
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Center pulsing Google AdMob Rewarded emblem & coin animation
    const pulse = 1 + Math.sin(t * Math.PI * 8) * 0.05;
    const cx = width / 2;
    const cy = height * 0.44;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(pulse, pulse);

    // Outer halo ring
    ctx.strokeStyle = completed
      ? "rgba(123, 241, 184, 0.8)"
      : "rgba(244, 197, 66, 0.55)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 56, 0, Math.PI * 2);
    ctx.stroke();

    // Inner coin disc
    const coinGrad = ctx.createRadialGradient(-12, -14, 6, 0, 0, 46);
    if (completed) {
      coinGrad.addColorStop(0, "#9CF8CC");
      coinGrad.addColorStop(1, "#2E8F64");
    } else {
      coinGrad.addColorStop(0, "#FFE58F");
      coinGrad.addColorStop(0.65, "#F4C542");
      coinGrad.addColorStop(1, "#C48A14");
    }
    ctx.fillStyle = coinGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, Math.PI * 2);
    ctx.fill();

    // Emblem text (+1 or checkmark)
    ctx.fillStyle = "#12211B";
    ctx.font = "800 30px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(completed ? "✓" : `+${rewardAmount}`, 0, 2);
    ctx.restore();

    // AdMob Test Video Creative caption on canvas
    ctx.fillStyle = "rgba(255, 255, 255, 0.96)";
    ctx.font = "800 20px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(
      completed ? "REWARD READY" : "GOOGLE ADMOB · TEST VIDEO AD",
      width / 2,
      height * 0.72
    );

    ctx.fillStyle = "rgba(210, 245, 228, 0.85)";
    ctx.font = "600 13px system-ui, -apple-system, sans-serif";
    ctx.fillText(
      completed
        ? `+${rewardAmount} FLOCK Credit Confirmed`
        : "Nice job! Test mode rewarded creative playing...",
      width / 2,
      height * 0.82
    );
  }, [visible, elapsedMs, totalMs, completed, rewardAmount]);

  if (!visible) return null;

  const progressPct = completed
    ? 100
    : Math.min(100, Math.round((elapsedMs / Math.max(1, totalMs)) * 100));
  const secondsLeft = completed ? 0 : Math.max(1, Math.ceil((totalMs - elapsedMs) / 1000));
  const elapsedSecondsDisplay = Math.min(totalSeconds, Math.floor(elapsedMs / 1000));

  const overlayNode = (
    <div
      className="fixed inset-0 flex flex-col justify-between text-white select-none"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        background:
          "radial-gradient(circle at 50% 25%, #173027 0%, #0C1512 60%, #050807 100%)",
      }}
      role="dialog"
      aria-modal="true"
      aria-label={copy.demoAd.testBadge}
    >
      {/* Top AdMob Player Bar */}
      <div className="flex items-center justify-between gap-2 px-4 pt-4 pb-3 border-b border-white/10">
        <div className="flex items-center gap-2 min-w-0">
          <span className="px-2 py-0.5 rounded bg-amber-400 text-[#181A18] text-[10px] font-black uppercase tracking-wider shrink-0">
            Test Ad
          </span>
          <span className="text-xs font-bold text-white/90 truncate">
            {copy.demoAd.testBadge}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div
            className="px-3 py-1 rounded-full text-xs font-extrabold tabular-nums inline-flex items-center gap-1.5 border"
            style={{
              backgroundColor: completed
                ? "rgba(66, 184, 131, 0.22)"
                : "rgba(255, 255, 255, 0.12)",
              borderColor: completed
                ? "rgba(66, 184, 131, 0.7)"
                : "rgba(255, 255, 255, 0.22)",
              color: completed ? "#7BF1B8" : "#FAF8F4",
            }}
          >
            {completed ? <CheckCircle2 size={14} /> : <Coins size={13} color="#F4C542" />}
            <span>
              {completed
                ? copy.demoAd.rewardGrantedBanner(rewardAmount)
                : copy.demoAd.rewardCountdown(secondsLeft)}
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              if (completed) {
                onCloseCompleted();
              } else {
                setConfirmExitOpen(true);
              }
            }}
            className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer transition-colors"
            aria-label={completed ? copy.creditsModal.closeCta : copy.demoAd.closeEarlyCta}
          >
            <X size={18} />
          </button>
        </div>
      </div>

      {/* Center Video Creative Viewport + End Card */}
      <div className="flex-1 flex flex-col items-center justify-center px-4 py-4 overflow-y-auto">
        <div className="w-full max-w-md rounded-3xl border border-white/15 bg-white/[0.06] backdrop-blur-md overflow-hidden flex flex-col shadow-2xl">
          {/* Live Animated Video Player Stage */}
          <div className="relative w-full aspect-video bg-[#08120E]">
            <canvas
              ref={canvasRef}
              width={640}
              height={360}
              className="w-full h-full block object-cover"
            />

            {/* Top-left / top-right video HUD badges */}
            <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none">
              <span className="px-2 py-0.5 rounded bg-black/60 border border-white/15 text-[10px] font-bold tracking-wide text-white/90 inline-flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span>{completed ? "END CARD" : "VIDEO AD"}</span>
              </span>

              <div className="flex items-center gap-1.5 pointer-events-auto">
                <span className="px-2 py-0.5 rounded bg-black/60 text-[10px] font-mono font-bold text-white/90 tabular-nums">
                  {formatClock(elapsedSecondsDisplay)} / {formatClock(totalSeconds)}
                </span>
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  className="w-7 h-7 rounded-full bg-black/60 hover:bg-black/80 flex items-center justify-center text-white cursor-pointer"
                  aria-label={muted ? "Unmute" : "Mute"}
                >
                  {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                </button>
              </div>
            </div>

            {/* Bottom smooth video timeline bar */}
            <div className="absolute left-0 right-0 bottom-0 h-1.5 bg-white/15">
              <div
                className="h-full"
                style={{
                  width: `${progressPct}%`,
                  background: completed
                    ? "#42B883"
                    : "linear-gradient(90deg, #F4C542 0%, #42B883 100%)",
                }}
              />
            </div>
          </div>

          {/* AdMob Companion Details Card */}
          <div className="p-5 flex flex-col gap-3.5 text-center">
            <div className="flex items-center justify-between text-[11px] text-white/70">
              <span className="inline-flex items-center gap-1 font-semibold">
                <ShieldCheck size={13} className="text-emerald-400" />
                <span>{copy.demoAd.installDemoBadge}</span>
              </span>
              <span className="inline-flex items-center gap-1 font-semibold text-emerald-300">
                <Sparkles size={12} />
                <span>+{rewardAmount} FLOCK</span>
              </span>
            </div>

            <div className="flex flex-col gap-1">
              <h4 className="text-base font-extrabold tracking-tight text-white">
                {copy.demoAd.headline}
              </h4>
              <p className="text-xs leading-relaxed text-white/80">
                {copy.demoAd.subheadline}
              </p>
            </div>

            <div className="w-full rounded-xl bg-black/35 border border-white/10 px-3 py-2 text-left">
              <div className="text-[10px] uppercase tracking-wider font-bold text-white/55">
                {copy.demoAd.unitLabel}
              </div>
              <div className="text-xs font-mono text-emerald-300 break-all mt-0.5">
                {adUnitId}
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] font-bold text-white/75 tabular-nums pt-0.5">
              <span>{progressPct}%</span>
              <span>
                {completed
                  ? copy.demoAd.rewardGrantedBanner(rewardAmount)
                  : copy.demoAd.rewardCountdown(secondsLeft)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Action Bar */}
      <div className="px-5 pb-6 pt-3 border-t border-white/10 flex items-center justify-center">
        {completed ? (
          <button
            type="button"
            onClick={onCloseCompleted}
            className="w-full max-w-md min-h-[48px] px-5 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-[#0B1C15] text-sm font-extrabold cursor-pointer inline-flex items-center justify-center gap-2 shadow-lg active:scale-[0.98] transition-transform"
          >
            <CheckCircle2 size={18} />
            <span>{copy.demoAd.closeCompletedCta(rewardAmount)}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmExitOpen(true)}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white/85 text-xs font-bold cursor-pointer transition-colors"
          >
            {copy.demoAd.closeEarlyCta}
          </button>
        )}
      </div>

      {/* Early Exit Confirmation Dialog */}
      {confirmExitOpen && !completed ? (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          style={{ position: "fixed", inset: 0, zIndex: 10000 }}
        >
          <div className="w-full max-w-sm rounded-2xl bg-[#16221D] border border-white/15 p-5 flex flex-col gap-4 shadow-2xl">
            <div>
              <h5 className="text-base font-extrabold text-white">
                {copy.demoAd.exitConfirmTitle}
              </h5>
              <p className="text-xs leading-relaxed text-white/80 mt-1.5">
                {copy.demoAd.exitConfirmBody}
              </p>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onDismissEarly}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer"
              >
                {copy.demoAd.exitLoseCta}
              </button>
              <button
                type="button"
                onClick={() => setConfirmExitOpen(false)}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#0B1C15] text-xs font-extrabold cursor-pointer"
              >
                {copy.demoAd.keepWatchingCta}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );

  if (typeof document !== "undefined") {
    return createPortal(overlayNode, document.body);
  }
  return overlayNode;
}
