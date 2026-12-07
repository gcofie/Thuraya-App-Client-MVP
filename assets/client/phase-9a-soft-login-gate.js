// ============================================================
// THURAYA CLIENT APP — Phase 9A Soft Login Gating (FULL LOGIC)
// Load AFTER app.js, group-booking.js and availability.js
// Purpose:
// - Let visitors browse and build bookings freely
// - At confirmation, gently encourage Google sign-in
// - Still allow guest booking
// - For signed-in users, require a complete saved profile before booking
// ============================================================

(function () {
  const P9 = {
    soloGuestAccepted: false,
    groupGuestAccepted: false,
    initRuns: 0,
  };

  function p9Auth() {
    return window.firebase && firebase.auth ? firebase.auth() : null;
  }

  function p9Db() {
    return window.firebase && firebase.firestore ? firebase.firestore() : null;
  }

  function p9CurrentUser() {
    return p9Auth()?.currentUser || null;
  }

  function p9Toast(message, type = "info") {
    if (typeof window.toast === "function") window.toast(message, type);
    else alert(message);
  }

  function p9GoTo(screenId) {
    if (typeof window.goToStep === "function") window.goToStep(screenId);
    else {
      document.querySelectorAll(".screen").forEach((s) => {
        s.classList.remove("active");
        s.style.display = "none";
      });
      const target = document.getElementById(screenId);
      if (target) {
        target.style.display = "flex";
        target.classList.add("active");
      }
    }
  }

  function p9FillProfileForm(user, profile = {}) {
    const nameEl = document.getElementById("prof_name");
    const emailEl = document.getElementById("prof_email");
    const phoneEl = document.getElementById("prof_phone");
    const genderEl = document.getElementById("prof_gender");
    const dobEl = document.getElementById("prof_dob");

    if (nameEl && !nameEl.value) nameEl.value = profile.name || profile.fullName || user?.displayName || "";
    if (emailEl) emailEl.value = profile.email || user?.email || "";
    if (phoneEl && !phoneEl.value) phoneEl.value = profile.phone || profile.Tel_Number || "";
    if (genderEl && profile.gender && !genderEl.value) genderEl.value = profile.gender;
    if (dobEl && !dobEl.value) dobEl.value = profile.dob || profile.Date_Of_Birth || profile.dateOfBirth || "";
  }

  function p9EnsureStyles() {
    if (document.getElementById("p9SoftGateStyles")) return;
    const style = document.createElement("style");
    style.id = "p9SoftGateStyles";
    style.textContent = `
      .p9-softgate-backdrop{
        position:fixed; inset:0; z-index:999999; display:flex; align-items:center; justify-content:center;
        background:rgba(24,18,14,.56); padding:22px; backdrop-filter:blur(8px);
      }
      .p9-softgate-card{
        width:min(448px,100%); background:#fffaf5; color:#2b211b; border-radius:28px;
        box-shadow:0 24px 74px rgba(0,0,0,.30); padding:26px;
        font-family:var(--font-sans, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif);
        border:1px solid rgba(120,90,60,.18);
      }
      .p9-softgate-mark{
        width:46px; height:46px; border-radius:999px; display:flex; align-items:center; justify-content:center;
        background:#2b211b; color:#fff; font-size:22px; margin-bottom:14px;
      }
      .p9-softgate-card h3{margin:0 0 8px; font-size:1.28rem; letter-spacing:-.02em;}
      .p9-softgate-card p{margin:0 0 16px; line-height:1.5; color:#6a5b50; font-size:.95rem;}
      .p9-softgate-benefits{display:grid; gap:8px; margin:14px 0 20px; color:#3b3028; font-size:.92rem;}
      .p9-softgate-benefits div{padding:10px 12px; border-radius:14px; background:rgba(255,255,255,.72); border:1px solid rgba(120,90,60,.08);}
      .p9-softgate-actions{display:grid; gap:10px;}
      .p9-softgate-primary,.p9-softgate-secondary,.p9-softgate-link{
        min-height:46px; border-radius:999px; border:0; cursor:pointer; font-weight:750; font-size:.95rem;
      }
      .p9-softgate-primary{background:#111; color:#fff;}
      .p9-softgate-secondary{background:#8c6239; color:#fff;}
      .p9-softgate-link{background:transparent; color:#6a5b50; text-decoration:underline;}
      .p9-soft-nudge{
        margin:12px 0; padding:12px 14px; border-radius:16px; background:#fff8ef; color:#6a4b2f;
        font-size:.88rem; line-height:1.45; border:1px solid rgba(140,98,57,.12);
      }
    `;
    document.head.appendChild(style);
  }

  function p9CloseGate() {
    document.getElementById("p9SoftGateModal")?.remove();
  }

  function p9ShowGuestGate({ isGroup = false, onContinue }) {
    p9EnsureStyles();
    p9CloseGate();

    const modal = document.createElement("div");
    modal.id = "p9SoftGateModal";
    modal.className = "p9-softgate-backdrop";
    modal.innerHTML = `
      <div class="p9-softgate-card" role="dialog" aria-modal="true" aria-label="Sign in suggestion">
        <div class="p9-softgate-mark">✦</div>
        <h3>Save your booking experience?</h3>
        <p>You can continue as a guest, or sign in to make future THURAYA visits faster and more personal.</p>
        <div class="p9-softgate-benefits">
          <div>✨ Faster booking next time</div>
          <div>📅 View your appointment history</div>
          <div>🎁 Birthday and loyalty surprises</div>
        </div>
        <div class="p9-softgate-actions">
          <button type="button" class="p9-softgate-primary" id="p9GateGoogleBtn">Continue with Google</button>
          <button type="button" class="p9-softgate-secondary" id="p9GateGuestBtn">Continue as Guest</button>
          <button type="button" class="p9-softgate-link" id="p9GateBackBtn">Review booking first</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    document.getElementById("p9GateBackBtn").onclick = p9CloseGate;

    document.getElementById("p9GateGuestBtn").onclick = async function () {
      p9CloseGate();
      if (isGroup) P9.groupGuestAccepted = true;
      else P9.soloGuestAccepted = true;
      await onContinue();
    };

    document.getElementById("p9GateGoogleBtn").onclick = async function () {
      try {
        const auth = p9Auth();
        if (!auth) throw new Error("Firebase Auth is not ready.");
        const provider = new firebase.auth.GoogleAuthProvider();
        p9CloseGate();
        await auth.signInWithPopup(provider);
        p9Toast("Signed in successfully. Please confirm your profile before completing the booking.", "success");
      } catch (e) {
        console.warn("Phase 9A Google sign-in skipped:", e);
        p9Toast("Google sign-in was not completed. You can still continue as guest.", "warning");
      }
    };
  }

  async function p9SignedProfileReady(user) {
    const db = p9Db();
    if (!user || !user.email || !db) return false;

    try {
      const snap = await db.collection("Client_Users").doc(user.email.toLowerCase()).get();
      if (p9CurrentUser() !== user) return false;
      const {data, complete} = window.bk_signedClientProfile(snap.data() || {});
      if (snap.exists && complete) return true;
      p9FillProfileForm(user, data);
      p9GoTo("screen-profile");
      p9Toast("Please add your name, phone number and date of birth before confirming your booking.", "info");
    } catch (error) {
      if (p9CurrentUser() === user) p9Toast("Could not verify your profile. Please try again.", "error");
    }
    return false;
  }

  function p9PatchSoloBooking() {
    if (window.__p9SoloBookingPatched || typeof window.bk_confirmBooking !== "function") return;
    window.__p9SoloBookingPatched = true;

    const originalConfirm = window.bk_confirmBooking;

    window.bk_confirmBooking = async function () {
      const user = p9CurrentUser();

      // Guest/visitor: only nudge once, then allow the normal booking logic to continue.
      if (!user && !P9.soloGuestAccepted) {
        return p9ShowGuestGate({
          isGroup: false,
          onContinue: () => window.bk_confirmBooking.apply(this, arguments),
        });
      }

      // Signed-in client: require completed profile before final booking write.
      if (user) {
        const ready = await p9SignedProfileReady(user);
        if (!ready) return;
      }

      return originalConfirm.apply(this, arguments);
    };
  }

  function p9PatchGroupBooking() {
    if (window.__p9GroupBookingPatched || typeof window.grp_confirmBooking !== "function") return;
    window.__p9GroupBookingPatched = true;

    const originalGroupConfirm = window.grp_confirmBooking;

    window.grp_confirmBooking = async function () {
      const user = p9CurrentUser();

      if (!user && !P9.groupGuestAccepted) {
        return p9ShowGuestGate({
          isGroup: true,
          onContinue: () => window.grp_confirmBooking.apply(this, arguments),
        });
      }

      if (user) {
        const ready = await p9SignedProfileReady(user);
        if (!ready) return;
      }

      return originalGroupConfirm.apply(this, arguments);
    };
  }

  function p9AddSoftNudges() {
    p9EnsureStyles();

    // Welcome-page sign-in nudge intentionally disabled for final THURAYA luxury welcome UI.
    // This removes the bottom beige message without touching booking/profile logic.

    const confirmBtn = document.getElementById("btnConfirmBooking");
    if (confirmBtn && !document.getElementById("p9ConfirmNudge")) {
      const nudge = document.createElement("div");
      nudge.id = "p9ConfirmNudge";
      nudge.className = "p9-soft-nudge";
      nudge.innerHTML = "💡 Tip: sign in at confirmation to save your details and make your next booking faster.";
      confirmBtn.insertAdjacentElement("beforebegin", nudge);
    }

    const groupConfirmBtn = document.getElementById("grp_btnConfirm");
    if (groupConfirmBtn && !document.getElementById("p9GroupConfirmNudge")) {
      const nudge = document.createElement("div");
      nudge.id = "p9GroupConfirmNudge";
      nudge.className = "p9-soft-nudge";
      nudge.innerHTML = "💡 Sign in to save this group booking under your client profile, or continue as guest.";
      groupConfirmBtn.insertAdjacentElement("beforebegin", nudge);
    }
  }

  function p9Init() {
    P9.initRuns += 1;
    p9PatchSoloBooking();
    p9PatchGroupBooking();
    p9AddSoftNudges();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(p9Init, 250));
  } else {
    setTimeout(p9Init, 250);
  }

  // Retry because app/group scripts create some handlers after DOM load.
  setTimeout(p9Init, 1000);
  setTimeout(p9Init, 2500);

  console.log("✅ Thuraya Client App Phase 9A soft login gating FULL logic loaded");
})();
