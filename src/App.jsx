import { createContext, useContext, useEffect, useRef, useState } from "react";
import { Link, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BadgeCheck, Bell, Building2, BusFront, Calculator, Camera, CheckCircle2, GitCompareArrows,
  CircleDollarSign, Eye, Hash, LayoutDashboard, LifeBuoy, LogOut, Mail, MapPin, Menu,
  MessageCircle, Pencil, Phone, Search, Settings, Trash2, Truck, UserRound, Users, Wallet, CreditCard,
  X, XCircle
} from "lucide-react";
import { api } from "./services/api";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const ToastContext = createContext(null);

function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const notify = {
    success: (message) => setToast({ type: "success", message, id: Date.now() }),
    error: (message) => setToast({ type: "error", message, id: Date.now() })
  };

  return (
    <ToastContext.Provider value={notify}>
      {children}
      <div className="toast-region" aria-live="polite" aria-atomic="true">
        {toast && (
          <div key={toast.id} className={`toast toast-${toast.type}`} role={toast.type === "error" ? "alert" : "status"}>
            {toast.type === "success" ? <CheckCircle2 size={21} /> : <XCircle size={21} />}
            <span>{toast.message}</span>
            <button className="toast-close" aria-label="Dismiss notification" onClick={() => setToast(null)}>
              <X size={17} />
            </button>
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}

function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used within ToastProvider");
  return context;
}

const navSections = [
  {
    title: "Overview",
    items: [{ label: "Dashboard", to: "/", icon: LayoutDashboard }]
  },
  {
    title: "Fleet & Trips",
    items: [
      { label: "Vehicles", to: "/vehicles", icon: Truck },
      { label: "Trips", to: "/trips", icon: BusFront },
      { label: "Vehicle Comparison", to: "/vehicle-comparison", icon: GitCompareArrows },
      { label: "Drivers", to: "/drivers", icon: UserRound },
      { label: "Transporters", to: "/parties", icon: Users }
    ]
  },
  {
    title: "Finance & Account",
    items: [
      { label: "Trip Calculator", to: "/trip-calculator", icon: Calculator },
      { label: "Profit / Loss", to: "/income", icon: CircleDollarSign },
      { label: "Balances", to: "/balances", icon: Wallet },
      { label: "Profile Settings", to: "/settings", icon: Settings }
    ]
  },
  {
    title: "Billing",
    items: [{ label: "Subscription", to: "/subscription", icon: CreditCard }]
  }
];

const PAYMENT_APPROVED_DISMISSED_KEY = "subscription-payment-approved-dismissed";

function getDismissedPaymentNotifications() {
  try {
    const value = JSON.parse(window.localStorage.getItem(PAYMENT_APPROVED_DISMISSED_KEY) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function persistDismissedPaymentNotification(id) {
  if (!id) return;
  try {
    const dismissed = getDismissedPaymentNotifications();
    if (!dismissed.includes(id)) {
      window.localStorage.setItem(PAYMENT_APPROVED_DISMISSED_KEY, JSON.stringify([...dismissed, id]));
    }
  } catch {
    // Notification state is still dismissed for the current page lifecycle.
  }
}

export default function App() {
  return (
    <ToastProvider>
      <AppContent />
    </ToastProvider>
  );
}

function AppContent() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [routeLoading, setRouteLoading] = useState(false);
  const location = useLocation();
  const queryClient = useQueryClient();
  const toast = useToast();
  const toastRef = useRef(toast);
  toastRef.current = toast;
  const sessionQuery = useQuery({
    queryKey: ["session"],
    queryFn: () => api("/auth/me").catch(() => null),
    retry: false
  });

  useEffect(() => {
    setRouteLoading(true);
    const timer = window.setTimeout(() => setRouteLoading(false), 350);
    return () => window.clearTimeout(timer);
  }, [location.pathname]);
  const systemStatusQuery = useQuery({
    queryKey: ["system-status"],
    queryFn: () => api("/public/system-status"),
    retry: false,
    refetchInterval: 60 * 1000
  });
  const notificationTrips = useQuery({
    queryKey: ["notifications", "trips"],
    queryFn: fetchAllTrips,
    enabled: Boolean(sessionQuery.data),
    retry: false
  });
  const subscriptionQuery = useQuery({
    queryKey: ["subscription", "state"],
    queryFn: () => api("/subscriptions/state"),
    enabled: Boolean(sessionQuery.data),
    retry: false,
    refetchInterval: 60 * 1000
  });
  const subscriptionPlansQuery = useQuery({
    queryKey: ["subscription", "plans"],
    queryFn: () => api("/subscriptions/plans"),
    enabled: Boolean(sessionQuery.data),
    retry: false,
    refetchInterval: 60 * 1000
  });

  useEffect(() => {
    if (sessionQuery.isLoading || !sessionQuery.data) return undefined;
    let timer;
    const expireSession = async () => {
      try {
        await api("/auth/logout", { method: "POST" });
        toastRef.current.success("You were logged out after 30 minutes of inactivity.");
      } catch (error) {
        toastRef.current.error(error.message || "Your session expired.");
      } finally {
        queryClient.clear();
        queryClient.setQueryData(["session"], null);
      }
    };
    const resetTimer = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(expireSession, 30 * 60 * 1000);
    };
    const activityEvents = ["mousemove", "click", "keydown", "touchstart", "scroll"];
    activityEvents.forEach((eventName) => window.addEventListener(eventName, resetTimer, { passive: true }));
    resetTimer();
    return () => {
      window.clearTimeout(timer);
      activityEvents.forEach((eventName) => window.removeEventListener(eventName, resetTimer));
    };
  }, [sessionQuery.isLoading, Boolean(sessionQuery.data), queryClient]);

  if (sessionQuery.isLoading) {
    return (
      <div className="loading-screen">
        <div>
          <span>Loading Transport Hisab...</span>
          <small>Developed by Mr. Sameer Khan</small>
        </div>
      </div>
    );
  }

  const session = sessionQuery.data;
  const subscriptionState = subscriptionQuery.data?.subscription;
  const subscriptionExpired = subscriptionState && (
    subscriptionState.status !== "trial" && subscriptionState.status !== "active"
  ) || (subscriptionState?.expiresAt && new Date(subscriptionState.expiresAt).getTime() <= Date.now());
  const subscriptionRemainingMilliseconds = subscriptionState?.expiresAt
    ? new Date(subscriptionState.expiresAt).getTime() - Date.now()
    : 0;
  const showSubscriptionCountdown = subscriptionRemainingMilliseconds > 0 &&
    subscriptionRemainingMilliseconds < 10 * 24 * 60 * 60 * 1000;
  if (systemStatusQuery.data?.maintenance?.enabled) {
    const maintenance = systemStatusQuery.data.maintenance;
    return (
      <div className="maintenance-screen">
        <div className="maintenance-card">
          <div className="maintenance-icon"><Settings size={30} /></div>
          <span className="eyebrow">Scheduled maintenance</span>
          <h1>We'll be back shortly</h1>
          <p>{maintenance.message}</p>
          {maintenance.expectedCompletionAt && (
            <small>Expected completion: {new Date(maintenance.expectedCompletionAt).toLocaleString()}</small>
          )}
        </div>
      </div>
    );
  }
  if (!session) return <AuthScreen />;
  const announcements = systemStatusQuery.data?.announcements || [];

  const pendingDeliveredTrips = (notificationTrips.data || []).filter((trip) =>
    trip.tripStatus !== "cancelled" &&
    trip.podStatus === "delivered" &&
    (trip.balanceStatus || "pending") !== "cleared" &&
    calculateTripBalanceCents(trip) > 0n
  );
  const notificationItems = pendingDeliveredTrips.map((trip) => {
    const vehicleNumber = typeof trip.vehicleId === "object"
      ? trip.vehicleId?.registrationNumber
      : "";
    const route = formatTripRoute(trip);
    return {
      key: `balance-${trip._id}`,
      icon: "balance",
      title: "Transporter balance pending",
      detail: `${getTripTransporterLabel(trip)} · ${trip.tripNumber || "Trip"}${vehicleNumber ? ` · ${vehicleNumber}` : ""} · POD delivered${route ? ` · ${route}` : ""} · ${formatRupees(centsToMoney(calculateTripBalanceCents(trip)))}`,
      to: "/balances"
    };
  });

  return (
    <div className="app-shell">
      {routeLoading && (
        <div className="global-route-loader" role="status" aria-live="polite" aria-label="Loading page">
          <span className="global-loader-spinner" />
          <strong>Loading…</strong>
        </div>
      )}
      {sidebarOpen && <button className="sidebar-backdrop" aria-label="Close navigation" onClick={() => setSidebarOpen(false)} />}
      <aside className={`sidebar ${sidebarOpen ? "open" : ""}`}>
        <div className="brand">
          <div className="brand-mark">
            {session.user?.profileImage
              ? <img src={session.user.profileImage} alt="" />
              : <Truck size={21} />}
          </div>
          <div className="brand-info">
            <strong>{session.user?.name || "Administrator"}</strong>
            <span>{session.business?.name || "Transport business"}</span>
          </div>
          <button className="sidebar-close" onClick={() => setSidebarOpen(false)}><X size={18} /></button>
        </div>
        {showSubscriptionCountdown && (
          <div className="sidebar-countdown">
            <span>{subscriptionState.status === "trial" ? "Trial expires in" : "Subscription expires in"}</span>
            <Countdown expiresAt={subscriptionState.expiresAt} compact/>
          </div>
        )}
        <nav className="nav-list" aria-label="Main navigation">
          {navSections.map((section) => (
            <section className="nav-section" key={section.title}>
              <h2 className="nav-section-title">{section.title}</h2>
              <div className="nav-section-links">
                {section.items.map((item) => (
                  <NavItem
                    key={item.to}
                    {...item}
                    locked={Boolean(subscriptionExpired && item.to !== "/subscription" && item.to !== "/settings")}
                    onNavigate={() => setSidebarOpen(false)}
                  />
                ))}
              </div>
            </section>
          ))}
        </nav>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button className="menu-button" onClick={() => setSidebarOpen(true)}><Menu size={20} /></button>
          <div className="search-box"><Search size={17} /><input placeholder="Search trips, vehicles, parties..." /></div>
          <div className="topbar-actions">
            <button className="quick-add" onClick={() => setQuickAddOpen(true)}>+ Quick Add</button>
            <button
              className={`topbar-icon-button ${notificationsOpen ? "active" : ""}`}
              title="Notifications"
              aria-label="Notifications"
              aria-expanded={notificationsOpen}
              onClick={() => setNotificationsOpen((open) => !open)}
            >
              <Bell size={18} />
              {notificationItems.length > 0 && <span className="notification-dot" />}
            </button>
            <Link className="topbar-profile" to="/settings" title="User profile" aria-label="Open user profile">
              {session.user?.profileImage
                ? <img src={session.user.profileImage} alt="" />
                : <UserRound size={19} />}
            </Link>
            <LogoutButton />
          </div>
        </header>
        {subscriptionExpired && location.pathname !== "/subscription" ? (
          <SubscriptionExpiredScreen />
        ) : (
        <Routes>
          <Route path="/" element={<Dashboard announcements={announcements} />} />
          <Route path="/vehicles" element={<VehiclesPage />} />
          <Route path="/trips" element={<TripsPage />} />
          <Route path="/vehicle-comparison" element={<VehicleComparisonPage />} />
          <Route path="/trip-calculator" element={<TripCalculatorPage />} />
          <Route path="/income" element={<ProfitLossPage />} />
          <Route path="/balances" element={<BalancesPage />} />
          <Route path="/drivers" element={<DriversPage />} />
          <Route path="/parties" element={<TransportersPage />} />
          <Route path="/settings" element={<ProfileSettings session={session} />} />
          <Route path="/subscription" element={<SubscriptionPage subscriptionQuery={subscriptionQuery} plansQuery={subscriptionPlansQuery} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        )}
      </main>
      {notificationsOpen && (
        <>
          <button className="notification-backdrop" aria-label="Close notifications" onClick={() => setNotificationsOpen(false)} />
          <aside className="notification-drawer" aria-label="Notifications">
            <header className="notification-drawer-header">
              <div><p className="eyebrow">Delivered POD balances</p><h2>Transporter notifications</h2></div>
              <button type="button" className="notification-close" aria-label="Close notifications" onClick={() => setNotificationsOpen(false)}><X size={18} /></button>
            </header>
            <div className="notification-drawer-summary">
              <span>{notificationItems.length}</span>
              <p>pending transporter balances</p>
            </div>
            <div className="notification-list">
              {notificationItems.length ? notificationItems.map((item) => (
                <Link className="notification-item" to={item.to} key={item.key} onClick={() => setNotificationsOpen(false)}>
                  <span className={`notification-item-icon ${item.icon}`}>
                    {item.icon === "driver" || item.icon === "transporter" ? <UserRound size={18} /> : item.icon === "balance" ? <Wallet size={18} /> : <Truck size={18} />}
                  </span>
                  <span className="notification-item-copy"><strong>{item.title}</strong><small>{item.detail}</small></span>
                </Link>
              )) : (
                <div className="notification-empty"><CheckCircle2 size={28} /><strong>All balances received</strong><span>No delivered-POD transporter balance is pending.</span></div>
              )}
            </div>
          </aside>
        </>
      )}
      {quickAddOpen && <TripFormModal onClose={() => setQuickAddOpen(false)} />}
      <SupportWidget />
    </div>
  );
}

function SupportWidget() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="support-widget">
      {isOpen && (
        <section className="support-panel" id="support-panel" aria-label="Help and support">
          <header className="support-panel-header">
            <div>
              <strong>Help &amp; Support</strong>
              <span>We’re here to help with your business.</span>
            </div>
            <button type="button" className="support-close" aria-label="Close support options" onClick={() => setIsOpen(false)}>
              <X size={17} />
            </button>
          </header>
          <a
            className="support-contact support-whatsapp"
            href="https://wa.me/919416401768?text=Hello%2C%20I%20need%20help%20with%20Transport%20Hisab"
            target="_blank"
            rel="noopener noreferrer"
          >
            <MessageCircle size={19} />
            <span><strong>Chat on WhatsApp</strong><small>Message us for assistance</small></span>
          </a>
        </section>
      )}
      <button
        type="button"
        className="support-trigger"
        aria-label={isOpen ? "Close help and support" : "Open help and support"}
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
      >
        {isOpen ? <X size={19} /> : <LifeBuoy size={19} />}
        <span>{isOpen ? "Close" : "Help & Support"}</span>
      </button>
    </div>
  );
}

function NavItem({ label, to, icon: Icon, locked = false, onNavigate }) {
  const location = useLocation();
  const active = location.pathname === to || (to !== "/" && location.pathname.startsWith(to));
  if (locked) {
    return (
      <span className="nav-item nav-item-locked" title="Subscription required" aria-disabled="true">
        <Icon size={18} /><span>{label}</span><span className="nav-lock">Locked</span>
      </span>
    );
  }
  return (
    <Link className={`nav-item ${active ? "active" : ""}`} to={to} onClick={onNavigate}>
      <Icon size={18} /><span>{label}</span>
    </Link>
  );
}

function LogoutButton() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const mutation = useMutation({
    mutationFn: () => api("/auth/logout", { method: "POST" }),
    onSuccess: () => {
      queryClient.clear();
      queryClient.setQueryData(["session"], null);
      toast.success("You have logged out successfully.");
    },
    onError: (error) => toast.error(error.message || "Logout failed. Please try again.")
  });
  return (
    <button
      className="logout-button"
      onClick={() => mutation.mutate()}
      disabled={mutation.isPending}
      aria-label={mutation.isPending ? "Logging out" : "Logout"}
      title={mutation.isPending ? "Logging out" : "Logout"}
    >
      <LogOut size={17} aria-hidden="true" />
      <span>{mutation.isPending ? "Logging out…" : "Logout"}</span>
    </button>
  );
}

function Countdown({ expiresAt, compact = false }) {
  const [remaining, setRemaining] = useState(Math.max(0, new Date(expiresAt).getTime() - Date.now()));
  useEffect(() => {
    const timer = window.setInterval(() => {
      setRemaining(Math.max(0, new Date(expiresAt).getTime() - Date.now()));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [expiresAt]);
  const totalSeconds = Math.floor(remaining / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const tone = remaining < 86400000 ? "danger" : remaining <= 259200000 ? "warning" : "success";
  return (
    <div className={`countdown countdown-${tone} ${compact ? "countdown-compact" : ""}`}>
      <strong>{String(days).padStart(2, "0")} Days</strong><span>:</span>
      <strong>{String(hours).padStart(2, "0")} Hours</strong><span>:</span>
      <strong>{String(minutes).padStart(2, "0")} Minutes</strong><span>:</span>
      <strong>{String(seconds).padStart(2, "0")} Seconds</strong>
    </div>
  );
}

function SubscriptionExpiredScreen() {
  return (
    <div className="subscription-expired-page">
      <div className="subscription-expired-card">
        <div className="subscription-lock-icon"><CreditCard size={34}/></div>
        <h1>Your subscription has expired.</h1>
        <p>Please select a plan and make payment to continue using our services.</p>
        <Link className="primary-button" to="/subscription">View Plans</Link>
        <Link className="secondary-button" to="/subscription">Make Payment</Link>
      </div>
    </div>
  );
}

function SubscriptionPage({ subscriptionQuery, plansQuery }) {
  const toast = useToast();
  const plans = plansQuery?.data || [];
  const [billingCycle, setBillingCycle] = useState("monthly");
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [utr, setUtr] = useState("");
  const [screenshotUrl, setScreenshotUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [upiCopied, setUpiCopied] = useState(false);
  const plansLoading = Boolean(plansQuery?.isLoading);
  const paymentSettingsQuery = useQuery({
    queryKey: ["subscription", "payment-settings"],
    queryFn: () => api("/subscriptions/payment-settings"),
    retry: false,
    staleTime: 0,
    refetchInterval: 10 * 1000
  });
  const [notifications, setNotifications] = useState([]);
  const [currentPlanCode, setCurrentPlanCode] = useState("");
  const [dismissedPaymentNotifications, setDismissedPaymentNotifications] = useState(
    () => getDismissedPaymentNotifications()
  );
  const state = subscriptionQuery.data;
  const subscriptionExpired = state?.subscription && (
    state.subscription.status !== "trial" &&
    state.subscription.status !== "active"
  ) || (state?.subscription?.expiresAt && new Date(state.subscription.expiresAt).getTime() <= Date.now());
  const visibleNotifications = notifications.filter((item) =>
    !(subscriptionExpired && item.title === "Payment approved") &&
    !(item.title === "Payment approved" && dismissedPaymentNotifications.includes(item._id))
  );
  useEffect(() => {
    api("/subscriptions/notifications").then(setNotifications).catch(() => {});
    api("/subscriptions/state").then((state) => setCurrentPlanCode(state.plan?.code || "")).catch(() => {});
  }, []);
  useEffect(() => {
    const approved = notifications.find((item) =>
      item.title === "Payment approved" &&
      !dismissedPaymentNotifications.includes(item._id)
    );
    if (!approved) return undefined;
    const timer = window.setTimeout(() => {
      dismissPaymentNotification(approved._id);
    }, 15 * 1000);
    return () => window.clearTimeout(timer);

    function dismissPaymentNotification(id) {
      persistDismissedPaymentNotification(id);
      setDismissedPaymentNotifications((current) =>
        current.includes(id) ? current : [...current, id]
      );
    }
  }, [notifications, dismissedPaymentNotifications]);
  function uploadScreenshot(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please upload an image.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setScreenshotUrl(String(reader.result));
    reader.readAsDataURL(file);
  }
  async function submitPayment(event) {
    event.preventDefault();
    setSubmitting(true);
    try {
      await api("/subscriptions/payments", {
        method: "POST",
        body: JSON.stringify({ planId: selectedPlan._id, billingCycle, utr, screenshotUrl })
      });
      setSubmitted(true);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSubmitting(false);
    }
  }
  async function copyUpiId() {
    const upiId = settings?.upiId;
    if (!upiId) return;
    try {
      await navigator.clipboard.writeText(upiId);
      setUpiCopied(true);
      window.setTimeout(() => setUpiCopied(false), 1800);
    } catch {
      toast.error("Unable to copy UPI ID.");
    }
  }
  if (plansLoading) return <div className="page"><div className="empty-list">Loading subscription plans…</div></div>;
  if (submitted) {
    return (
      <div className="modal-backdrop" role="presentation">
        <section className="payment-success" role="dialog" aria-modal="true" aria-label="Payment submitted">
          <CheckCircle2 size={46}/>
          <h1>Thank You!</h1>
          <p>Your payment is under review. Our team will verify your payment and aims to activate your services within 2–3 hours.</p>
          <button className="primary-button" onClick={() => { setSubmitted(false); setSelectedPlan(null); setUtr(""); setScreenshotUrl(""); }}>Done</button>
        </section>
      </div>
    );
  }
  const settings = paymentSettingsQuery.data || state?.paymentSettings;
  const getPlanPrice = (plan) => {
    const base = billingCycle === "monthly" ? plan.monthlyPrice : plan.yearlyPrice;
    const discount = billingCycle === "monthly" ? plan.discounts?.monthly : plan.discounts?.yearly;
    return Math.round(base * (1 - (discount || 0) / 100));
  };
  const amount = selectedPlan ? getPlanPrice(selectedPlan) : 0;
  return (
    <div className="page subscription-page">
      <div className="page-heading">
        <div><p className="eyebrow">Billing & subscription</p><h1>Choose your plan</h1><p className="dashboard-heading-copy">Manage your fleet growth with a flexible vehicle-based plan.</p></div>
      </div>
      {state?.subscription && (
        <section className="subscription-status-card">
          <div><span className="eyebrow">Current subscription</span><h2>{state.subscription.status === "trial" ? "7-day free trial" : state.plan?.name || "Active subscription"}</h2></div>
          <Countdown expiresAt={state.subscription.expiresAt}/>
        </section>
      )}
      {visibleNotifications.length > 0 && (
        <section className="subscription-notifications">
          {visibleNotifications.map((item) => (
            <article key={item._id}>
              <CheckCircle2 size={18}/>
              <div><strong>{item.title}</strong><span>{item.message}</span></div>
              {item.title === "Payment approved" && (
                <button
                  type="button"
                  aria-label="Dismiss payment approved message"
                  onClick={() => {
                    persistDismissedPaymentNotification(item._id);
                    setDismissedPaymentNotifications((current) =>
                      current.includes(item._id) ? current : [...current, item._id]
                    );
                  }}
                >
                  <X size={16}/>
                </button>
              )}
            </article>
          ))}
        </section>
      )}
      <div className="billing-toggle" role="group" aria-label="Billing cycle">
        <button className={billingCycle === "monthly" ? "active" : ""} onClick={() => setBillingCycle("monthly")}>Monthly</button>
        <button className={billingCycle === "yearly" ? "active" : ""} onClick={() => setBillingCycle("yearly")}>Yearly <span>Save more</span></button>
      </div>
      <div className="pricing-grid">
        {plans.map((plan) => (
          <article className={`pricing-card ${plan.recommended ? "recommended" : ""}`} key={plan._id}>
            {plan.recommended && <span className="recommended-badge">Recommended</span>}
            {currentPlanCode === plan.code && <span className="current-plan-badge">Current plan</span>}
            <h2>{plan.name}</h2>
            <p>{plan.truckMin === plan.truckMax ? `${plan.truckMax} trucks` : `${plan.truckMin}–${plan.truckMax} trucks`}</p>
            <div className="price">
              <strong>₹{getPlanPrice(plan).toLocaleString("en-IN")}</strong>
              <span>/ {billingCycle === "monthly" ? "month" : "year"}</span>
            </div>
            {billingCycle === "yearly" && (
              <p className="yearly-savings">Save ₹{Math.max(0, plan.monthlyPrice * 12 - plan.yearlyPrice).toLocaleString("en-IN")} annually</p>
            )}
            {plan.features?.length > 0 && <ul>{plan.features.map((feature) => <li key={feature}><CheckCircle2 size={16}/>{feature}</li>)}</ul>}
            <button className={plan.recommended ? "primary-button" : "secondary-button"} onClick={() => setSelectedPlan(plan)}>
              {currentPlanCode === plan.code ? "Renew / Extend" : "Subscribe / Upgrade"}
            </button>
          </article>
        ))}
      </div>
      {selectedPlan && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setSelectedPlan(null)}>
          <section className="payment-modal" role="dialog" aria-modal="true" aria-label="Submit subscription payment">
            <header><div><span className="eyebrow">Secure payment</span><h2>{selectedPlan.name} · {billingCycle}</h2></div><button onClick={() => setSelectedPlan(null)} aria-label="Close payment modal"><X size={20}/></button></header>
            <form onSubmit={submitPayment}>
              <div className="payment-summary"><span>Final payable amount</span><strong>₹{amount.toLocaleString("en-IN")}</strong></div>
              <div className="payment-details">
                <div className="payment-merchant">
                  <span className="payment-merchant-label">Pay to</span>
                  <strong>{settings?.merchantName || "Merchant"}</strong>
                </div>
                {settings?.paymentMethod === "qr" ? (
                  <div className="payment-qr-instruction">
                    <Camera size={18}/>
                    <span>Scan the QR code below to complete your payment</span>
                  </div>
                ) : (
                  <div className="upi-payment-card">
                    <span className="upi-payment-label">UPI ID</span>
                    <button type="button" className={`upi-id ${upiCopied ? "copied" : ""}`} onClick={copyUpiId} disabled={!settings?.upiId}>
                      <code>{settings?.upiId || "Not configured"}</code>
                      <span>{upiCopied ? "Copied" : "Copy"}</span>
                    </button>
                    <small>Tap the highlighted UPI ID to copy it</small>
                  </div>
                )}
                {settings?.paymentInstructions && <p className="payment-instructions">{settings.paymentInstructions}</p>}
              </div>
              {settings?.paymentMethod === "qr" && settings?.qrCodeUrl && <img className="payment-qr" src={settings.qrCodeUrl} alt="Payment QR code"/>}
              {settings?.paymentMethod === "upi" ? (
                <label>Transaction reference / UTR<input value={utr} onChange={(e) => setUtr(e.target.value)} minLength={6} maxLength={80} required/></label>
              ) : (
                <label>Payment screenshot<input type="file" accept="image/*" onChange={uploadScreenshot} required/></label>
              )}
              <button className="primary-button" disabled={submitting || (settings?.paymentMethod === "upi" ? utr.trim().length < 6 : !screenshotUrl)}>{submitting ? "Submitting…" : "Submit Payment"}</button>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}

function Dashboard({ announcements = [] }) {
  const [selectedVehicleId, setSelectedVehicleId] = useState("");
  const [expandedTransporterId, setExpandedTransporterId] = useState("");
  const vehicles = useQuery({
    queryKey: ["vehicles", "dashboard"],
    queryFn: () => api("/vehicles?limit=100")
  });
  const tripsQuery = useQuery({
    queryKey: ["trips", "all"],
    queryFn: fetchAllTrips
  });
  const driversQuery = useQuery({
    queryKey: ["drivers", "dashboard"],
    queryFn: () => api("/drivers")
  });
  const trips = tripsQuery.data || [];
  const selectedVehicle = vehicles.data?.find((vehicle) => vehicle._id === selectedVehicleId);
  const vehicleTrips = selectedVehicleId
    ? trips.filter((trip) => {
      const vehicleId = typeof trip.vehicleId === "object" ? trip.vehicleId?._id : trip.vehicleId;
      return vehicleId === selectedVehicleId;
    })
    : trips;
  const activeCount = vehicles.data?.filter((vehicle) => vehicle.status === "active").length ?? 0;
  const currentMonth = new Date();
  const month = sumTripFinancials(vehicleTrips.filter((trip) => {
    const date = new Date(trip.tripDate);
    return date.getFullYear() === currentMonth.getFullYear() && date.getMonth() === currentMonth.getMonth();
  }));
  const activeVehicleTrips = vehicleTrips.filter((trip) => trip.tripStatus !== "cancelled");
  return (
    <div className="page">
      {announcements.length > 0 && (
        <div className="breaking-news" aria-label="Breaking news">
          <span className="breaking-news-label">Breaking News</span>
          <marquee behavior="scroll" direction="left" scrollamount="5">
            {announcements.map((item) => (
              <span className="breaking-news-item" key={item._id}>
                <strong>{item.title}</strong> — {item.body}
              </span>
            ))}
          </marquee>
        </div>
      )}
      <div className="page-heading">
        <div>
          <p className="eyebrow">Today</p>
          <h1>Business Overview</h1>
          <p className="dashboard-heading-copy">A clear view of your fleet, trips and monthly financial performance.</p>
        </div>
        <Link className="primary-button" to="/trips">+ New Trip</Link>
      </div>
      <div className="dashboard-vehicle-filter">
        <label htmlFor="dashboard-vehicle">Show dashboard for</label>
        <select
          id="dashboard-vehicle"
          value={selectedVehicleId}
          onChange={(event) => setSelectedVehicleId(event.target.value)}
          disabled={vehicles.isLoading || vehicles.isError}
        >
          <option value="">All vehicles</option>
          {vehicles.data?.map((vehicle) => (
            <option value={vehicle._id} key={vehicle._id}>{vehicle.registrationNumber}</option>
          ))}
        </select>
        {vehicles.isError && <span className="dashboard-vehicle-error">Vehicle list unavailable: {vehicles.error.message}</span>}
      </div>
      <div className="stat-grid dashboard-stat-grid">
        <StatCard
          title={selectedVehicleId ? "Selected Vehicle" : "Total Vehicles"}
          value={vehicles.isLoading ? "—" : selectedVehicleId ? selectedVehicle?.registrationNumber || "Vehicle unavailable" : String(vehicles.data?.length ?? 0)}
          detail={selectedVehicleId
            ? selectedVehicle ? `${selectedVehicle.vehicleType} · ${selectedVehicle.status}` : "Selected vehicle unavailable"
            : `${activeCount} active`}
          action={<Link className="dashboard-card-action" to="/vehicles">Add Vehicle</Link>}
        />
        <StatCard
          title="Total Trips"
          value={tripsQuery.isLoading || tripsQuery.isError ? "—" : String(vehicleTrips.length)}
          detail={tripsQuery.isError
            ? "Trip data unavailable"
            : selectedVehicle ? `For ${selectedVehicle.registrationNumber}` : "Across all vehicles"}
          action={<Link className="dashboard-card-action" to="/trips">View Trips</Link>}
        />
        <StatCard
          title="Total Drivers"
          value={driversQuery.isLoading ? "—" : String(driversQuery.data?.length ?? 0)}
          detail={`${driversQuery.data?.filter((driver) => driver.status === "active").length ?? 0} active`}
          action={<Link className="dashboard-card-action" to="/drivers">View</Link>}
        />
        <StatCard
          title="Monthly Profit / Loss"
          value={tripsQuery.isLoading || tripsQuery.isError ? "—" : formatRupees(centsToMoney(month.profit))}
          detail={tripsQuery.isError ? "Trip data unavailable" : "Income minus trip expenses"}
        />
      </div>
      <section className="dashboard-charts">
        <div className="panel dashboard-chart-panel">
          <div className="panel-heading"><div><p className="eyebrow">Financials</p><h2>Revenue & Payments</h2></div></div>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={activeVehicleTrips.slice(0, 8).map((trip) => ({ name: trip.tripNumber, revenue: Number(centsToMoney(tripFreightCents(trip))), payments: Number(centsToMoney(tripAdvanceCents(trip))) }))}>
              <CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" /><YAxis /><Tooltip /><Legend /><Bar dataKey="revenue" fill="#2563eb" /><Bar dataKey="payments" fill="#22c55e" />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="panel dashboard-chart-panel">
          <div className="panel-heading"><div><p className="eyebrow">Activity</p><h2>Trips Overview</h2></div></div>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={activeVehicleTrips.slice(0, 8).map((trip, index) => ({ name: trip.tripNumber, trips: index + 1 }))}>
              <CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" /><YAxis allowDecimals={false} /><Tooltip /><Legend /><Line type="monotone" dataKey="trips" stroke="#7c3aed" />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>
      <section className="panel">
        <div className="panel-heading">
          <div><p className="eyebrow">Latest activity</p><h2>{selectedVehicle ? `Recent Trips · ${selectedVehicle.registrationNumber}` : "Recent Trips"}</h2></div>
          <Link className="dashboard-section-link" to="/trips">View all trips</Link>
        </div>
        {tripsQuery.isLoading ? <div className="empty-list">Loading recent trips...</div> : tripsQuery.isError ? (
          <div className="empty-list">Recent trips could not be loaded.</div>
        ) : activeVehicleTrips.length ? (
          <div className="dashboard-recent-table">
            <table className="trips-table">
            <thead><tr><th>Trip date</th><th>Route</th><th>Transporter</th><th>Vehicle</th><th>Freight / Bal.</th><th>Profit/Loss</th><th>POD</th></tr></thead>
            <tbody>{activeVehicleTrips.slice(0, 5).map((trip) => {
                const transporterLabel = getTripTransporterLabel(trip);
                const expanded = expandedTransporterId === trip._id;
                const transporterWords = transporterLabel.split(/\s+/);
                const firstWord = transporterWords[0];
                const hasMoreTransporterWords = transporterWords.length > 1 && transporterLabel !== "Transporter unavailable";
                const profit = calculateTripProfitCents(trip);
                return <tr key={trip._id}>
                  <td>{formatTripDate(trip.tripDate)}</td>
                  <td><TripRouteSummary trip={trip} /></td>
                  <td>
                    <div className="trip-transporter-cell">
                      <span className="trip-transporter-name">{expanded ? transporterLabel : firstWord}</span>
                      {hasMoreTransporterWords && (
                        <button
                          type="button"
                          className="transporter-view-button"
                          aria-expanded={expanded}
                          onClick={() => setExpandedTransporterId((current) => current === trip._id ? "" : trip._id)}
                        >{expanded ? "Hide" : "View"}</button>
                      )}
                    </div>
                  </td>
                  <td>{trip.vehicleId?.registrationNumber || "Vehicle unavailable"}</td>
                  <td><strong>{formatRupees(centsToMoney(tripFreightCents(trip)))}</strong><small>Remaining balance {formatRupees(centsToMoney(calculateTripBalanceCents(trip)))}</small></td>
                  <td className={trip.tripStatus === "completed" ? profit < 0n ? "financial-loss" : "financial-profit" : "balance-due"}>
                    {trip.tripStatus === "completed"
                      ? formatRupees(centsToMoney(profit))
                      : formatRupees(centsToMoney(calculateTripBalanceCents(trip)))}
                  </td>
                  <td><span className={`status pod-${trip.podStatus}`}>{podLabel(trip.podStatus)}</span></td>
                </tr>;
              })}</tbody>
            </table>
          </div>
      ) : <div className="empty-list">
        {selectedVehicleId
          ? vehicleTrips.length ? "No active trips for this vehicle." : "No trips for this vehicle yet."
          : vehicleTrips.length ? "No active trips yet." : <>No trips recorded yet. <Link to="/trips">Create your first trip</Link></>}
      </div>}
      </section>
    </div>
  );
}

function StatCard({ title, value, detail, action }) {
  return (
    <article className="stat-card">
      <span>{title}</span>
      <strong>{value}</strong>
      <small>{detail}</small>
      {action}
    </article>
  );
}

function toDateInput(value) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
}

function RenewalBadge({ date }) {
  if (!date) return <span className="renewal-badge renewal-empty">—</span>;
  const expiry = new Date(date);
  if (Number.isNaN(expiry.getTime())) return <span className="renewal-badge renewal-empty">—</span>;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const remaining = Math.ceil((expiry.getTime() - today.getTime()) / 86400000);
  let label = "Valid";
  let tone = "valid";
  let indicator = "🟢";
  if (remaining <= 0) { label = remaining === 0 ? "Due Today" : "Expired"; tone = "expired"; indicator = "🔴"; }
  else if (remaining <= 15) { label = "Renewal Due Soon"; tone = "due"; indicator = "🟠"; }
  else if (remaining <= 30) { label = "Upcoming Renewal"; tone = "upcoming"; indicator = "🟡"; }
  return <span className={`renewal-badge renewal-${tone}`} title={label}><span>{indicator}</span>{remaining} days<small>{label}</small></span>;
}

function exportTripsExcel(trips) {
  const escapeXml = (value) => String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const rows = trips.map((trip) => [
    formatTripDate(trip.tripDate),
    formatTripRoute(trip),
    getTripTransporterLabel(trip),
    trip.vehicleId?.registrationNumber || "",
    centsToMoney(tripFreightCents(trip)),
    centsToMoney(calculateTripBalanceCents(trip)),
    podLabel(trip.podStatus)
  ]);
  const worksheet = [["Date", "Route", "Transporter", "Vehicle", "Freight", "Remaining balance", "POD"], ...rows]
    .map((row) => `<Row>${row.map((cell) => `<Cell><Data ss:Type="String">${escapeXml(cell)}</Data></Cell>`).join("")}</Row>`).join("");
  const xml = `<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Trips"><Table>${worksheet}</Table></Worksheet></Workbook>`;
  const url = URL.createObjectURL(new Blob([xml], { type: "application/vnd.ms-excel" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `trips-${new Date().toISOString().slice(0, 10)}.xls`;
  link.click();
  URL.revokeObjectURL(url);
}

function exportTripsPdf(trips) {
  const printWindow = window.open("", "_blank");
  if (!printWindow) return;
  const rows = trips.map((trip) => `<tr><td>${formatTripDate(trip.tripDate)}</td><td>${formatTripRoute(trip)}</td><td>${getTripTransporterLabel(trip)}</td><td>${trip.vehicleId?.registrationNumber || ""}</td><td>${formatRupees(centsToMoney(tripFreightCents(trip)))}</td><td>${formatRupees(centsToMoney(calculateTripBalanceCents(trip)))}</td></tr>`).join("");
  printWindow.document.write(`<html><head><title>Trips Report</title><style>body{font-family:Arial;padding:24px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #ccc;padding:6px;font-size:12px}th{background:#f1f5f9}</style></head><body><h1>Trips Report</h1><table><thead><tr><th>Date</th><th>Route</th><th>Transporter</th><th>Vehicle</th><th>Freight</th><th>Balance</th></tr></thead><tbody>${rows}</tbody></table></body></html>`);
  printWindow.document.close();
  printWindow.onload = () => printWindow.print();
}

function VehiclesPage() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [showForm, setShowForm] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState(null);
  const [viewingVehicle, setViewingVehicle] = useState(null);
  const [error, setError] = useState("");
  const vehicles = useQuery({
    queryKey: ["vehicles"],
    queryFn: () => api("/vehicles?limit=100")
  });
  const saveVehicle = useMutation({
    mutationFn: ({ id, data }) => api(id ? `/vehicles/${id}` : "/vehicles", {
      method: id ? "PATCH" : "POST",
      body: JSON.stringify(data)
    }),
    onSuccess: () => {
      setShowForm(false);
      setEditingVehicle(null);
      setError("");
      queryClient.invalidateQueries({ queryKey: ["vehicles"] });
      toast.success(editingVehicle ? "Vehicle updated successfully." : "Vehicle added successfully.");
    },
    onError: (mutationError) => setError(mutationError.message)
  });

  function openVehicleForm(vehicle = null) {
    setEditingVehicle(vehicle);
    setError("");
    setShowForm(true);
  }

  function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    saveVehicle.mutate({
      id: editingVehicle?._id,
      data: {
        registrationNumber: String(form.get("registrationNumber")).trim(),
        vehicleType: String(form.get("vehicleType")).trim(),
        model: String(form.get("model") || "").trim(),
        make: String(form.get("make") || "").trim(),
        insuranceDate: String(form.get("insuranceDate") || "") || undefined,
        permitExpiry: String(form.get("permitExpiry") || "") ? `${form.get("permitExpiry")}T00:00:00Z` : undefined,
        taxRenewalDate: String(form.get("taxRenewalDate") || "") || undefined,
        pucExpiry: String(form.get("pucExpiry") || "") ? `${form.get("pucExpiry")}T00:00:00Z` : undefined,
        weightPassing: String(form.get("weightPassing") || "").trim(),
        status: String(form.get("status") || "active")
      }
    });
  }

  return (
    <div className="page">
      <div className="page-heading">
        <div><p className="eyebrow">Fleet</p><h1>Vehicles</h1></div>
      <button className="primary-button" onClick={() => openVehicleForm()}>+ Add Vehicle</button>
      </div>
      {showForm && (
      <form className="form-panel" onSubmit={submit} key={editingVehicle?._id || "new-vehicle"}>
          <div className="form-row">
          <label>Registration Number<input name="registrationNumber" defaultValue={editingVehicle?.registrationNumber || ""} required minLength={3} maxLength={20} placeholder="MH 12 AB 1234" /></label>
          <label>Vehicle Type<select name="vehicleType" defaultValue={editingVehicle?.vehicleType || "Open"} required>
            <option value="Open">Open</option><option value="Container">Container</option>
            {editingVehicle?.vehicleType && !["Open", "Container"].includes(editingVehicle.vehicleType) && <option value={editingVehicle.vehicleType}>{editingVehicle.vehicleType} (legacy)</option>}
          </select></label>
          <label>Make<input name="make" defaultValue={editingVehicle?.make || ""} maxLength={80} placeholder="Tata" /></label>
          <label>Model<input name="model" defaultValue={editingVehicle?.model || ""} maxLength={80} placeholder="407" /></label>
          <label>Insurance Date (365-day expiry)<input name="insuranceDate" type="date" defaultValue={toDateInput(editingVehicle?.insuranceDate)} /></label>
          <label>Permit Renewal Date<input name="permitExpiry" type="date" defaultValue={toDateInput(editingVehicle?.permitExpiry)} /></label>
          <label>Tax Renewal Date<input name="taxRenewalDate" type="date" defaultValue={toDateInput(editingVehicle?.taxRenewalDate)} /></label>
          <label>PUC Renewal Date<input name="pucExpiry" type="date" defaultValue={toDateInput(editingVehicle?.pucExpiry)} /></label>
          <label>Weight Passing<input name="weightPassing" defaultValue={editingVehicle?.weightPassing || ""} maxLength={50} placeholder="e.g. 12 tonnes" /></label>
          <label>Status<select name="status" defaultValue={editingVehicle?.status || "active"}>
            <option value="active">Active</option><option value="inactive">Inactive</option><option value="maintenance">Maintenance</option>
          </select></label>
          </div>
          {error && <div className="form-error">{error}</div>}
        <div className="form-actions">
          <button type="button" className="secondary-button" onClick={() => { setShowForm(false); setEditingVehicle(null); }}>Cancel</button>
          <button className="primary-button" disabled={saveVehicle.isPending}>{saveVehicle.isPending ? "Saving..." : editingVehicle ? "Update Vehicle" : "Save Vehicle"}</button>
        </div>
        </form>
      )}
      {vehicles.isLoading ? <div className="panel">Loading vehicles...</div> : vehicles.data?.length ? (
        <div className="table-panel">
          <table><thead><tr><th>Vehicle Number</th><th>Type</th><th>Model</th><th>Insurance</th><th>Permit</th><th>Tax</th><th>PUC</th><th>Status</th><th>Actions</th></tr></thead><tbody>
            {vehicles.data.map((vehicle) => <tr key={vehicle._id}>
              <td><strong>{vehicle.registrationNumber}</strong></td><td>{vehicle.vehicleType}</td>
              <td>{vehicle.model || "—"}</td>
              <td><RenewalBadge date={vehicle.insuranceExpiry || vehicle.insuranceDate} /></td>
              <td><RenewalBadge date={vehicle.permitExpiry} /></td>
              <td><RenewalBadge date={vehicle.taxRenewalDate} /></td>
              <td><RenewalBadge date={vehicle.pucExpiry} /></td>
              <td><span className={`status ${vehicle.status}`}>{vehicle.status}</span></td>
              <td><div className="trip-actions">
                <button className="icon-action" aria-label={`View ${vehicle.registrationNumber}`} title="View vehicle" onClick={() => setViewingVehicle(vehicle)}><Eye size={16} /></button>
                <button className="icon-action" aria-label={`Edit ${vehicle.registrationNumber}`} title="Edit vehicle" onClick={() => openVehicleForm(vehicle)}><Pencil size={16} /></button>
              </div></td>
            </tr>)}
          </tbody></table>
        </div>
      ) : (
        <section className="empty-panel"><Truck size={36} /><h2>Add your first vehicle</h2><p>Start by recording a registration number and vehicle type.</p><button className="primary-button" onClick={() => openVehicleForm()}>Add Vehicle</button></section>
      )}
      {viewingVehicle && (
        <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setViewingVehicle(null)}>
          <section className="trip-modal" role="dialog" aria-modal="true">
            <header className="trip-modal-header"><div><p className="eyebrow">Vehicle record</p><h2>{viewingVehicle.registrationNumber}</h2></div><button className="modal-close" onClick={() => setViewingVehicle(null)}><X size={20} /></button></header>
            <div className="driver-details-grid">
              <div><span>Vehicle Type</span><strong>{viewingVehicle.vehicleType}</strong></div><div><span>Model</span><strong>{viewingVehicle.model || "—"}</strong></div>
              <div><span>Weight Passing</span><strong>{viewingVehicle.weightPassing || "—"}</strong></div><div><span>Status</span><strong>{viewingVehicle.status}</strong></div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

function TransportersPage() {
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingTransporter, setEditingTransporter] = useState(null);
  const [viewingTransporter, setViewingTransporter] = useState(null);
  const transporters = useQuery({
    queryKey: ["transporters", search],
    queryFn: () => api(`/transporters${search ? `?search=${encodeURIComponent(search)}` : ""}`)
  });

  function addTransporter() {
    setEditingTransporter(null);
    setShowForm(true);
  }

  function editTransporter(transporter) {
    setViewingTransporter(null);
    setEditingTransporter(transporter);
    setShowForm(true);
  }

  return (
    <div className="page">
      <div className="page-heading">
        <div><p className="eyebrow">Contacts</p><h1>Transporters</h1></div>
        <button className="primary-button" onClick={addTransporter}>+ Add transporter</button>
      </div>
      <div className="transporter-toolbar">
        <p>Save transporter contacts and business cards so they’re ready when you create a trip.</p>
        <label className="trip-search"><Search size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search transporters or phone numbers" /></label>
      </div>
      {transporters.isLoading ? <div className="panel">Loading transporters...</div> : transporters.isError ? (
        <section className="empty-panel"><h2>Transporters could not be loaded</h2><p>{transporters.error.message}</p><button className="secondary-button" onClick={() => transporters.refetch()}>Try again</button></section>
      ) : transporters.data?.length ? (
        <div className="transporter-grid">
          {transporters.data.map((transporter) => (
            <article className="transporter-card" key={transporter._id}>
              <div className="transporter-card-heading">
                <div className="transporter-card-icon"><Truck size={20} /></div>
                <div><h2>{transporter.transportName}</h2><p>{transporter.transporterName}</p></div>
              </div>
              <div className="transporter-card-contact">
                <span><Phone size={15} />{transporter.mobile}</span>
              </div>
              <div className="transporter-card-actions">
                <button className="secondary-button" onClick={() => setViewingTransporter(transporter)}>Business card / details</button>
                <button className="icon-action" aria-label={`Edit ${transporter.transportName}`} title="Edit transporter" onClick={() => editTransporter(transporter)}><Pencil size={16} /></button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <section className="empty-panel"><Users size={36} /><h2>{search ? "No matching transporters" : "No transporters saved yet"}</h2><p>{search ? "Try another name or phone number." : "Add a transporter once and select them every time you create a trip."}</p>{!search && <button className="primary-button" onClick={addTransporter}>Add your first transporter</button>}</section>
      )}
      {showForm && <TransporterForm transporter={editingTransporter} onClose={() => setShowForm(false)} />}
      {viewingTransporter && <TransporterDetailsModal transporter={viewingTransporter} onClose={() => setViewingTransporter(null)} onEdit={editTransporter} />}
    </div>
  );
}

function TransporterForm({ transporter, onClose }) {
  const isEditing = Boolean(transporter?._id);
  const details = useQuery({
    queryKey: ["transporters", transporter?._id],
    queryFn: () => api(`/transporters/${transporter._id}`),
    enabled: isEditing
  });

  if (isEditing && details.isLoading) {
    return <div className="modal-backdrop"><section className="trip-modal transporter-modal"><div className="panel">Loading transporter details...</div></section></div>;
  }
  if (isEditing && details.isError) {
    return <div className="modal-backdrop"><section className="trip-modal transporter-modal"><div className="form-error">{details.error.message}</div><button className="secondary-button" onClick={onClose}>Close</button></section></div>;
  }

  return <TransporterFormFields key={transporter?._id || "new"} transporter={details.data || null} onClose={onClose} />;
}

function TransporterFormFields({ transporter, onClose }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [businessCardImage, setBusinessCardImage] = useState(transporter?.businessCardImage || "");
  const [error, setError] = useState("");
  const saveTransporter = useMutation({
    mutationFn: (data) => api(transporter ? `/transporters/${transporter._id}` : "/transporters", {
      method: transporter ? "PATCH" : "POST",
      body: JSON.stringify(data)
    }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["transporters"] });
      await queryClient.invalidateQueries({ queryKey: ["trips"] });
      toast.success(transporter ? "Transporter details updated." : "Transporter added successfully.");
      onClose();
    },
    onError: (saveError) => {
      setError(saveError.message || "Could not save this transporter.");
      toast.error(saveError.message || "Could not save this transporter.");
    }
  });

  async function selectBusinessCard(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError("");
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Choose a JPG, PNG or WebP business card photo.");
      event.target.value = "";
      return;
    }
    if (file.size > 512 * 1024) {
      setError("The business card photo must be 512 KB or smaller.");
      event.target.value = "";
      return;
    }
    try {
      const imageData = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error("Could not read the selected business card."));
        reader.readAsDataURL(file);
      });
      setBusinessCardImage(String(imageData));
    } catch (imageError) {
      setError(imageError.message);
    }
    event.target.value = "";
  }

  function submit(event) {
    event.preventDefault();
    setError("");
    const form = new FormData(event.currentTarget);
    saveTransporter.mutate({
      transportName: String(form.get("transportName")).trim(),
      transporterName: String(form.get("transporterName")).trim(),
      mobile: String(form.get("mobile")).trim(),
      businessCardImage
    });
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="trip-modal transporter-modal" role="dialog" aria-modal="true" aria-labelledby="transporter-form-title">
        <header className="trip-modal-header">
          <div><p className="eyebrow">Contact book</p><h2 id="transporter-form-title">{transporter ? "Edit transporter" : "Add transporter"}</h2></div>
          <button type="button" className="modal-close" aria-label="Close form" onClick={onClose}><X size={20} /></button>
        </header>
        <form className="transporter-form" onSubmit={submit}>
          <div className="transporter-form-grid">
            <label>Transport name<input name="transportName" defaultValue={transporter?.transportName || ""} placeholder="e.g. North Star Logistics" required maxLength={120} /></label>
            <label>Transporter name<input name="transporterName" defaultValue={transporter?.transporterName || ""} placeholder="Contact person’s name" required maxLength={100} /></label>
            <label>Contact number<input name="mobile" type="tel" inputMode="numeric" pattern="[0-9]{10}" defaultValue={transporter?.mobile || ""} placeholder="10-digit mobile number" required minLength={10} maxLength={10} title="Enter exactly 10 digits" /></label>
          </div>
          <div className="business-card-field">
            <div className="business-card-copy"><strong>Business card photo</strong><span>Keep a photo of their card for future reference. JPG, PNG or WebP · up to 512 KB.</span></div>
            {businessCardImage && <img className="business-card-preview" src={businessCardImage} alt="Business card preview" />}
            <div className="business-card-actions">
              <label className="secondary-button business-card-upload"><Camera size={16} />{businessCardImage ? "Replace photo" : "Upload photo"}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={selectBusinessCard} /></label>
              {businessCardImage && <button className="text-button" type="button" onClick={() => setBusinessCardImage("")}>Remove photo</button>}
            </div>
          </div>
          {error && <div className="form-error" role="alert">{error}</div>}
          <footer className="trip-modal-actions">
            <button type="button" className="secondary-button" onClick={onClose}>Cancel</button>
            <button className="primary-button" disabled={saveTransporter.isPending}>{saveTransporter.isPending ? "Saving..." : "Save transporter"}</button>
          </footer>
        </form>
      </section>
    </div>
  );
}

function TransporterDetailsModal({ transporter, onClose, onEdit }) {
  const details = useQuery({
    queryKey: ["transporters", transporter._id],
    queryFn: () => api(`/transporters/${transporter._id}`)
  });
  const current = details.data || transporter;

  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="trip-modal transporter-modal" role="dialog" aria-modal="true" aria-labelledby="transporter-details-title">
        <header className="trip-modal-header">
          <div><p className="eyebrow">Saved contact</p><h2 id="transporter-details-title">{current.transportName}</h2></div>
          <button type="button" className="modal-close" aria-label="Close details" onClick={onClose}><X size={20} /></button>
        </header>
        {details.isLoading ? <div className="panel">Loading contact details...</div> : details.isError ? (
          <div className="form-error">{details.error.message}</div>
        ) : (
          <div className="transporter-details">
            <h3>{current.transporterName}</h3>
            <p><Phone size={16} />{current.mobile}</p>
            {current.businessCardImage
              ? <img className="business-card-full" src={current.businessCardImage} alt={`${current.transportName} business card`} />
              : <div className="business-card-empty">No business card photo uploaded.</div>}
            <div className="transporter-detail-actions">
              <button className="secondary-button" onClick={onClose}>Close</button>
              <button className="primary-button" onClick={() => onEdit(current)}>Edit details</button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

function TripsPage() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [vehicleFilter, setVehicleFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [expandedTransporterId, setExpandedTransporterId] = useState("");
  const [editingTrip, setEditingTrip] = useState(null);
  const trips = useQuery({
    queryKey: ["trips", "all"],
    queryFn: fetchAllTrips
  });
  const vehicles = useQuery({
    queryKey: ["vehicles", "trip-filters"],
    queryFn: () => api("/vehicles?limit=100")
  });
  const deleteTrip = useMutation({
    mutationFn: (tripId) => api(`/trips/${tripId}`, { method: "DELETE" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["trips"] });
      toast.success("Trip deleted successfully.");
    },
    onError: (error) => toast.error(error.message || "Could not delete the trip.")
  });

  function removeTrip(trip) {
    if (window.confirm(`Delete trip ${trip.tripNumber}? This hides it from your trip list.`)) {
      deleteTrip.mutate(trip._id);
    }
  }

  const allTrips = trips.data || [];
  const activeTrips = allTrips.filter((trip) => trip.tripStatus !== "cancelled");
  const searchTerm = search.trim().toLocaleLowerCase();
  const filteredTrips = activeTrips.filter((trip) => {
    const tripDate = new Date(trip.tripDate).toISOString().slice(0, 10);
    const vehicleId = typeof trip.vehicleId === "object" ? trip.vehicleId?._id : trip.vehicleId;
    const searchable = [
      trip.tripNumber,
      getTripTransporterLabel(trip),
      trip.transporterId?.mobile,
      formatTripRoute(trip),
      trip.vehicleId?.registrationNumber
    ].filter(Boolean).join(" ").toLocaleLowerCase();
    return (!searchTerm || searchable.includes(searchTerm)) &&
      (!statusFilter || (
        statusFilter === "process"
          ? trip.tripStatus === "planned" || trip.tripStatus === "in_progress"
          : trip.tripStatus === statusFilter
      )) &&
      (!vehicleFilter || vehicleId === vehicleFilter) &&
      (!dateFrom || tripDate >= dateFrom) &&
      (!dateTo || tripDate <= dateTo);
  });
  const totals = sumTripFinancials(filteredTrips);
  const processTripCount = filteredTrips.filter((trip) => trip.tripStatus !== "completed").length;
  const completedTripCount = filteredTrips.filter((trip) => trip.tripStatus === "completed").length;

  return (
    <div className="page">
      <div className="page-heading">
        <div><p className="eyebrow">Trip register</p><h1>Trips</h1></div>
        <button className="primary-button" onClick={() => setEditingTrip({})}>+ Add Trip</button>
      </div>
      <div className="trip-toolbar">
        <label className="trip-search"><Search size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search trip, vehicle, transporter or route" /></label>
        <div className="trip-status-counts">
          <span>{filteredTrips.length} of {activeTrips.length} trips</span>
          <span><strong>{processTripCount}</strong> Process</span>
          <span><strong>{completedTripCount}</strong> Completed</span>
        </div>
      </div>
      <div className="trip-filters">
        <label>Status<select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
          <option value="">All statuses</option><option value="process">Process</option><option value="completed">Completed</option>
        </select></label>
        <label>Vehicle<select value={vehicleFilter} onChange={(event) => setVehicleFilter(event.target.value)}>
          <option value="">All vehicles</option>
          {vehicles.data?.map((vehicle) => <option value={vehicle._id} key={vehicle._id}>{vehicle.registrationNumber}</option>)}
        </select></label>
        <label>From date<input type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} /></label>
        <label>To date<input type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} /></label>
        <div className="trip-export-actions">
          <button type="button" className="secondary-button" onClick={() => exportTripsExcel(filteredTrips)}>Export to Excel</button>
          <button type="button" className="secondary-button" onClick={() => exportTripsPdf(filteredTrips)}>Export to PDF</button>
        </div>
      </div>
      {!trips.isLoading && !trips.isError && (
        <div className="stat-grid financial-stat-grid trip-summary-grid">
          <StatCard title="Trips shown" value={String(filteredTrips.length)} detail="Matching current filters" />
          <StatCard title={totals.profit < 0n ? "Net loss" : "Net profit"} value={formatRupees(centsToMoney(totals.profit))} detail="For trips matching current filters" />
        </div>
      )}
      {trips.isLoading ? <div className="panel">Loading trips...</div> : trips.isError ? (
        <section className="empty-panel"><h2>Trips could not be loaded</h2><p>{trips.error.message}</p><button className="secondary-button" onClick={() => trips.refetch()}>Try again</button></section>
      ) : filteredTrips.length ? (
        <div className="table-panel">
          <table className="trips-table">
            <thead><tr><th>Trip date</th><th>Route</th><th>Transporter</th><th>Vehicle</th><th>Total freight</th><th>My total freight</th><th>Total expenses</th><th>Net profit / loss</th><th>Advance received</th><th>Remaining balance</th><th>POD</th><th>Actions</th></tr></thead>
            <tbody>{filteredTrips.map((trip) => {
              const transporterLabel = getTripTransporterLabel(trip);
              const expanded = expandedTransporterId === trip._id;
              const transporterWords = transporterLabel.split(/\s+/);
              const firstWord = transporterWords[0];
              const hasMoreTransporterWords = transporterWords.length > 1 && transporterLabel !== "Transporter unavailable";
              const freight = tripFreightCents(trip);
              const myFreight = freight - tripCommissionCents(trip);
              const expenses = tripOperatingExpenseCents(trip);
              const profit = myFreight - expenses;
              return (
                <tr key={trip._id}>
                  <td>{formatTripDate(trip.tripDate)}</td>
                  <td><TripRouteSummary trip={trip} /></td>
                  <td>
                    <div className="trip-transporter-cell">
                      <span className="trip-transporter-name">{expanded ? transporterLabel : firstWord}</span>
                      {hasMoreTransporterWords && (
                        <button
                          type="button"
                          className="transporter-view-button"
                          aria-expanded={expanded}
                          onClick={() => setExpandedTransporterId((current) => current === trip._id ? "" : trip._id)}
                        >{expanded ? "Hide" : "View"}</button>
                      )}
                    </div>
                  </td>
                  <td>{trip.vehicleId?.registrationNumber || "Vehicle unavailable"}</td>
                  <td>{formatRupees(centsToMoney(freight))}</td>
                  <td>{formatRupees(centsToMoney(myFreight))}</td>
                  <td>{formatRupees(centsToMoney(expenses))}</td>
                  <td className={profit < 0n ? "financial-loss" : "financial-profit"}>{formatRupees(centsToMoney(profit))}</td>
                  <td>{formatRupees(centsToMoney(tripAdvanceCents(trip)))}</td>
                  <td className="balance-due">{formatRupees(centsToMoney(calculateTripBalanceCents(trip)))}</td>
                  <td><span className={`status pod-${trip.podStatus}`}>{podLabel(trip.podStatus)}</span></td>
                  <td><div className="trip-actions">
                    <button className="icon-action" aria-label={`Edit ${trip.tripNumber}`} title={trip.balanceStatus === "cleared" ? "Cleared balances cannot be edited" : "Edit trip"} disabled={trip.balanceStatus === "cleared"} onClick={() => setEditingTrip(trip)}><Pencil size={16} /></button>
                    <button className="icon-action delete" aria-label={`Delete ${trip.tripNumber}`} title="Delete trip" disabled={deleteTrip.isPending || trip.balanceStatus === "cleared"} onClick={() => removeTrip(trip)}><Trash2 size={16} /></button>
                  </div></td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
      ) : (
        <section className="empty-panel"><Truck size={36} /><h2>{activeTrips.length ? "No trips match these filters" : allTrips.length ? "No active trips" : "No trips yet"}</h2><p>{activeTrips.length ? "Try changing the search or filters." : allTrips.length ? "Cancelled trips are hidden from this list." : "Add your first trip using Quick Add or the button below."}</p>{!allTrips.length && <button className="primary-button" onClick={() => setEditingTrip({})}>Add Trip</button>}</section>
      )}
      {editingTrip && <TripFormModal trip={editingTrip._id ? editingTrip : null} onClose={() => setEditingTrip(null)} />}
    </div>
  );
}

function VehicleComparisonPage() {
  const [selectedVehicleIds, setSelectedVehicleIds] = useState(null);
  const [vehiclePickerOpen, setVehiclePickerOpen] = useState(false);
  const [driverFilter, setDriverFilter] = useState("");
  const [routeFilter, setRouteFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const tripsQuery = useQuery({ queryKey: ["trips", "all"], queryFn: fetchAllTrips });
  const vehiclesQuery = useQuery({
    queryKey: ["vehicles", "comparison"],
    queryFn: () => api("/vehicles?limit=100")
  });
  const trips = (tripsQuery.data || []).filter((trip) => trip.tripStatus !== "cancelled");
  const driverOptions = [...new Map(trips
    .filter((trip) => getTripDriverId(trip) && trip.driverId?.fullName)
    .map((trip) => [getTripDriverId(trip), trip.driverId.fullName]))
    .entries()]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const vehicleIds = selectedVehicleIds
    ? new Set(selectedVehicleIds)
    : new Set((vehiclesQuery.data || []).map((vehicle) => vehicle._id));
  const vehiclesByRoute = new Map();
  trips.forEach((trip) => {
    const route = getTripRouteKey(trip);
    const vehicleId = getTripVehicleId(trip);
    if (!route || !vehicleId) return;
    const ids = vehiclesByRoute.get(route) || new Set();
    ids.add(vehicleId);
    vehiclesByRoute.set(route, ids);
  });
  const routeOptions = [...new Map(trips.map((trip) => [
    getTripRouteKey(trip),
    { key: getTripRouteKey(trip), label: formatTripRoute(trip) }
  ])).values()]
    .filter((route) => route.key && (vehiclesByRoute.get(route.key)?.size || 0) > 1)
    .sort((a, b) => a.label.localeCompare(b.label));
  const filteredTrips = trips.filter((trip) => {
    const vehicleId = getTripVehicleId(trip);
    const driverId = getTripDriverId(trip);
    const tripDate = new Date(trip.tripDate).toISOString().slice(0, 10);
    return vehicleIds.has(vehicleId) &&
      (!driverFilter || (driverFilter === "unassigned" ? !driverId : driverId === driverFilter)) &&
      (!routeFilter || getTripRouteKey(trip) === routeFilter) &&
      (!dateFrom || tripDate >= dateFrom) &&
      (!dateTo || tripDate <= dateTo);
  });
  const routeVehicleCounts = new Map();
  filteredTrips.forEach((trip) => {
    const key = getTripRouteKey(trip);
    const vehicleId = getTripVehicleId(trip);
    if (!key || !vehicleId) return;
    const count = routeVehicleCounts.get(key) || new Set();
    count.add(vehicleId);
    routeVehicleCounts.set(key, count);
  });
  const comparisonTrips = filteredTrips.filter((trip) => (routeVehicleCounts.get(getTripRouteKey(trip))?.size || 0) > 1);
  const compareFields = [
    ["Freight", (trip) => tripFreightCents(trip)],
    ["Diesel", (trip) => tripCategoryCents(trip, "dieselExpense")],
    ["FASTag", (trip) => tripCategoryCents(trip, "fastagRecharge")],
    ["Advance", (trip) => tripAdvanceCents(trip)],
    ["Extra expenses", (trip) => tripCategoryCents(trip, "extraExpense")],
    ["Driver expenses", (trip) => tripCategoryCents(trip, "driverExpense")],
    ["Transporter commission", (trip) => tripCategoryCents(trip, "transporterCommission")],
    ["Total expenses", (trip) => tripExpenseCents(trip)],
    ["Remaining transporter balance", (trip) => calculateTripBalanceCents(trip)]
  ];
  const expenseFields = new Set(["Diesel", "FASTag", "Extra expenses", "Driver expenses", "Transporter commission", "Total expenses"]);
  const routeVehicleAmounts = new Map();
  comparisonTrips.forEach((trip) => {
    const route = getTripRouteKey(trip);
    const vehicleId = getTripVehicleId(trip);
    const vehiclesOnRoute = routeVehicleAmounts.get(route) || new Map();
    const vehicleTotals = vehiclesOnRoute.get(vehicleId) || { tripCount: 0, amounts: {} };
    vehicleTotals.tripCount += 1;
    compareFields.forEach(([label, amount]) => {
      vehicleTotals.amounts[label] = (vehicleTotals.amounts[label] || 0n) + amount(trip);
    });
    vehiclesOnRoute.set(vehicleId, vehicleTotals);
    routeVehicleAmounts.set(route, vehiclesOnRoute);
  });
  function getOtherVehicleMinimum(trip, label) {
    const currentVehicleId = getTripVehicleId(trip);
    const otherVehicleTotals = [...(routeVehicleAmounts.get(getTripRouteKey(trip)) || new Map())]
      .filter(([vehicleId]) => vehicleId !== currentVehicleId)
      .map(([, totals]) => totals.amounts[label] / BigInt(totals.tripCount));
    return otherVehicleTotals.length ? otherVehicleTotals.reduce((minimum, amount) => amount < minimum ? amount : minimum) : null;
  }
  const loading = tripsQuery.isLoading || vehiclesQuery.isLoading;
  const failure = tripsQuery.error || vehiclesQuery.error;

  return (
    <div className="page">
      <div className="page-heading">
        <div><p className="eyebrow">Fleet performance</p><h1>Vehicle Comparison</h1></div>
      </div>
      <p className="financial-explainer">Compare saved trips for vehicles on the same route. Higher expense values are highlighted within each route.</p>
      <section className="comparison-filters">
        <div className="comparison-vehicle-picker">
          <strong>Vehicles</strong>
          <button
            type="button"
            className="comparison-vehicle-dropdown"
            aria-haspopup="listbox"
            aria-expanded={vehiclePickerOpen}
            onClick={() => setVehiclePickerOpen((open) => !open)}
          >
            <span>{selectedVehicleIds === null
              ? "All vehicles"
              : selectedVehicleIds.length
                ? `${selectedVehicleIds.length} vehicle${selectedVehicleIds.length === 1 ? "" : "s"} selected`
                : "No vehicles selected"}</span>
            <span aria-hidden="true">{vehiclePickerOpen ? "▲" : "▼"}</span>
          </button>
          {vehiclePickerOpen && (
            <div className="comparison-vehicle-menu" role="listbox" aria-multiselectable="true">
              <div className="comparison-vehicle-menu-actions">
                <button type="button" className="text-button" onClick={() => setSelectedVehicleIds(null)}>Select all</button>
                <button type="button" className="text-button" onClick={() => setSelectedVehicleIds([])}>Clear</button>
              </div>
              <div className="comparison-vehicle-list">
                {(vehiclesQuery.data || []).map((vehicle) => (
                  <label key={vehicle._id}>
                    <input
                      type="checkbox"
                      checked={selectedVehicleIds === null || selectedVehicleIds.includes(vehicle._id)}
                      onChange={(event) => setSelectedVehicleIds((current) => {
                        const allIds = (vehiclesQuery.data || []).map((item) => item._id);
                        const currentIds = current === null ? allIds : current;
                        const nextIds = event.target.checked
                          ? [...new Set([...currentIds, vehicle._id])]
                          : currentIds.filter((id) => id !== vehicle._id);
                        return nextIds.length === allIds.length ? null : nextIds;
                      })}
                    />
                    <span>{vehicle.registrationNumber}</span>
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>
        <label>Driver<select value={driverFilter} onChange={(event) => setDriverFilter(event.target.value)}>
          <option value="">All drivers</option><option value="unassigned">Unassigned</option>
          {driverOptions.map((driver) => <option value={driver.id} key={driver.id}>{driver.name}</option>)}
        </select></label>
        <label>Route<select value={routeFilter} onChange={(event) => setRouteFilter(event.target.value)}>
          <option value="">Routes with comparable vehicles</option>
          {routeOptions.map((route) => <option value={route.key} key={route.key}>{route.label}</option>)}
        </select></label>
        <label>From date<input type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} /></label>
        <label>To date<input type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} /></label>
      </section>
      {loading ? <div className="panel">Loading trip comparisons...</div> : failure ? (
        <section className="empty-panel"><h2>Comparison data could not be loaded</h2><p>{failure.message}</p><button className="secondary-button" onClick={() => { tripsQuery.refetch(); vehiclesQuery.refetch(); }}>Try again</button></section>
      ) : comparisonTrips.length ? (
        <div className="table-panel comparison-table-wrap">
          <table className="trips-table comparison-table">
            <thead><tr><th>Trip / Date</th><th>Vehicle</th><th>Driver</th><th>Route</th>{compareFields.map(([label]) => <th key={label}>{label}</th>)}</tr></thead>
            <tbody>{comparisonTrips.map((trip) => {
              return (
                <tr key={trip._id}>
                  <td><strong>{trip.tripNumber}</strong><small>{formatTripDate(trip.tripDate)}</small></td>
                  <td>{trip.vehicleId?.registrationNumber || "Vehicle unavailable"}</td>
                  <td>{trip.driverId?.fullName || "Not assigned"}</td>
                  <td>{formatTripRoute(trip)}</td>
                  {compareFields.map(([label, amount]) => {
                    const value = amount(trip);
                    const otherVehicleMinimum = getOtherVehicleMinimum(trip, label);
                    return <td className={expenseFields.has(label) && otherVehicleMinimum !== null && value > otherVehicleMinimum ? "comparison-higher-cost" : ""} key={label}>{formatRupees(centsToMoney(value))}</td>;
                  })}
                </tr>
              );
            })}</tbody>
          </table>
        </div>
      ) : (
        <section className="empty-panel"><GitCompareArrows size={36} /><h2>No comparable trips found</h2><p>Select vehicles and a date range with saved trips on a shared route to see their actual expenses.</p></section>
      )}
    </div>
  );
}

function ProfitLossPage() {
  const tripsQuery = useQuery({
    queryKey: ["trips", "all"],
    queryFn: fetchAllTrips
  });
  const trips = tripsQuery.data || [];
  const totals = sumTripFinancials(trips);

  return (
    <div className="page">
      <div className="page-heading">
        <div><p className="eyebrow">Financial summary</p><h1>Profit / Loss</h1></div>
      </div>
      <p className="financial-explainer">Net profit is freight less trip expenses, including transporter commission. Advance payments affect the final balance, not profit. Cancelled trips are excluded.</p>
      <div className="stat-grid financial-stat-grid">
        <StatCard title="Total Trip Income" value={tripsQuery.isLoading || tripsQuery.isError ? "—" : formatRupees(centsToMoney(totals.income))} detail={tripsQuery.isError ? "Trip data unavailable" : `${totals.tripCount} active trips`} />
        <StatCard title="Total Trip Expenses" value={tripsQuery.isLoading || tripsQuery.isError ? "—" : formatRupees(centsToMoney(totals.expenses))} detail={tripsQuery.isError ? "Trip data unavailable" : "Excludes advances"} />
        <StatCard
          title={tripsQuery.isLoading || tripsQuery.isError ? "Net Profit / Loss" : totals.profit < 0n ? "Net Loss" : "Net Profit"}
          value={tripsQuery.isLoading || tripsQuery.isError ? "—" : formatRupees(centsToMoney(totals.profit))}
          detail={tripsQuery.isError ? "Trip data unavailable" : "Trip profit before advance deductions"}
        />
      </div>
      {tripsQuery.isLoading ? <div className="panel">Calculating trip results...</div> : tripsQuery.isError ? (
        <section className="empty-panel"><h2>Profit / loss could not be calculated</h2><p>{tripsQuery.error.message}</p></section>
      ) : totals.tripCount ? (
        <div className="table-panel">
          <table className="trips-table">
            <thead><tr><th>Trip / Date</th><th>Transporter</th><th>Vehicle</th><th>Freight income</th><th>Trip expenses</th><th>Net profit</th></tr></thead>
            <tbody>{trips.filter((trip) => trip.tripStatus !== "cancelled").map((trip) => {
              const profit = calculateTripProfitCents(trip);
              return (
                <tr key={trip._id}>
                  <td><strong>{trip.tripNumber}</strong><small>{formatTripDate(trip.tripDate)}</small></td>
                  <td>{getTripTransporterLabel(trip)}</td>
                  <td>{trip.vehicleId?.registrationNumber || "Vehicle unavailable"}</td>
                  <td>{formatRupees(centsToMoney(tripFreightCents(trip)))}</td>
                  <td>{formatRupees(sumTripExpenses(trip))}</td>
                  <td className={profit < 0n ? "financial-loss" : "financial-profit"}>{formatRupees(centsToMoney(profit))}</td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
      ) : (
        <section className="empty-panel"><CircleDollarSign size={36} /><h2>No trip financials yet</h2><p>Add trips to see freight income, costs and profit or loss.</p></section>
      )}
    </div>
  );
}

const defaultTripCalculatorValues = {
  totalFreight: "90000",
  transporterCommission: "3000",
  diesel: "30000",
  driver: "5000",
  fastag: "10000",
  extraExpenses: "5000"
};

function TripCalculatorPage() {
  const [values, setValues] = useState(defaultTripCalculatorValues);
  const amount = (value) => Number(value) || 0;
  const totalFreight = amount(values.totalFreight);
  const myFreight = totalFreight - amount(values.transporterCommission);
  const totalExpenses =
    amount(values.diesel) +
    amount(values.driver) +
    amount(values.fastag) +
    amount(values.extraExpenses);
  const netProfit = myFreight - totalExpenses;
  const updateValue = (event) => {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
  };
  const fields = [
    { name: "totalFreight", label: "Total freight" },
    { name: "transporterCommission", label: "Transporter commission" },
    { name: "diesel", label: "Diesel" },
    { name: "driver", label: "Driver" },
    { name: "fastag", label: "FASTag" },
    { name: "extraExpenses", label: "Extra expenses" }
  ];

  return (
    <div className="page trip-calculator-page">
      <div className="page-heading">
        <div><p className="eyebrow">Freight &amp; expenses</p><h1>Trip Profit Calculator</h1></div>
        <button className="secondary-button calculator-reset" type="button" onClick={() => setValues(defaultTripCalculatorValues)}>
          Reset values
        </button>
      </div>
      <p className="calculator-intro">Enter your trip amounts to see your take-home freight and profit update instantly.</p>

      <div className="calculator-results" aria-live="polite">
        <section className="calculator-result">
          <span>Total freight</span>
          <strong>{formatRupees(totalFreight)}</strong>
          <small>Before transporter commission</small>
        </section>
        <section className="calculator-result">
          <span>Total expenses</span>
          <strong>{formatRupees(totalExpenses)}</strong>
          <small>Diesel, driver, FASTag &amp; extras</small>
        </section>
        <section className={`calculator-result calculator-profit ${netProfit < 0 ? "calculator-loss" : ""}`}>
          <span>Net {netProfit < 0 ? "loss" : "profit"}</span>
          <strong>{formatRupees(netProfit)}</strong>
          <small>After commission and trip expenses</small>
        </section>
      </div>

      <div className="calculator-content">
        <section className="calculator-card">
          <div className="calculator-section-heading">
            <span className="calculator-section-icon"><Truck size={19} /></span>
            <div><h2>Freight details</h2><p>Your earnings from this trip</p></div>
          </div>
          <div className="calculator-fields">
            {fields.slice(0, 2).map((field) => (
              <label className="calculator-field" key={field.name}>
                <span>{field.label}</span>
                <span className="calculator-input-wrap">
                  <span aria-hidden="true">₹</span>
                  <input
                    type="number"
                    name={field.name}
                    min="0"
                    max="999999999999.99"
                    step="0.01"
                    value={values[field.name]}
                    onChange={updateValue}
                    aria-label={field.label}
                  />
                </span>
              </label>
            ))}
          </div>
          <div className="calculator-subtotal">
            <span>My total freight</span>
            <strong>{formatRupees(myFreight)}</strong>
          </div>
        </section>

        <section className="calculator-card">
          <div className="calculator-section-heading">
            <span className="calculator-section-icon expenses"><CircleDollarSign size={19} /></span>
            <div><h2>Trip expenses</h2><p>Add the costs for this trip</p></div>
          </div>
          <div className="calculator-fields">
            {fields.slice(2).map((field) => (
              <label className="calculator-field" key={field.name}>
                <span>{field.label}</span>
                <span className="calculator-input-wrap">
                  <span aria-hidden="true">₹</span>
                  <input
                    type="number"
                    name={field.name}
                    min="0"
                    max="999999999999.99"
                    step="0.01"
                    value={values[field.name]}
                    onChange={updateValue}
                    aria-label={field.label}
                  />
                </span>
              </label>
            ))}
          </div>
          <div className="calculator-subtotal">
            <span>Total expenses</span>
            <strong>{formatRupees(totalExpenses)}</strong>
          </div>
        </section>
      </div>
    </div>
  );
}

function BalancesPage() {
  const [selectedTransporter, setSelectedTransporter] = useState("");
  const [balanceStatus, setBalanceStatus] = useState("pending");
  const [editingTrip, setEditingTrip] = useState(null);
  const queryClient = useQueryClient();
  const toast = useToast();
  const tripsQuery = useQuery({
    queryKey: ["trips", "all"],
    queryFn: fetchAllTrips
  });
  const transportersQuery = useQuery({
    queryKey: ["transporters"],
    queryFn: () => api("/transporters")
  });
  const trips = (tripsQuery.data || []).filter((trip) => trip.tripStatus !== "cancelled");
  const transporters = getTransporters(trips, transportersQuery.data || []);
  const selectedKey = selectedTransporter;
  const selectedTrips = selectedKey
    ? trips.filter((trip) =>
        getTripTransporterKey(trip) === selectedKey &&
        (trip.balanceStatus || "pending") === balanceStatus
      )
    : [];
  const totalBalance = selectedTrips.reduce((current, trip) => current + calculateTripBalanceCents(trip), 0n);
  const clearBalance = useMutation({
    mutationFn: (tripId) => api(`/trips/${tripId}/clear`, { method: "POST" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["trips"] });
      toast.success("Balance marked as cleared.");
    },
    onError: (error) => toast.error(error.message || "Could not clear this balance.")
  });
  const updatePod = useMutation({
    mutationFn: ({ tripId, podStatus }) => api(`/trips/${tripId}/pod`, {
      method: "PATCH",
      body: JSON.stringify({ podStatus })
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["trips"] });
      toast.success("POD status updated.");
    },
    onError: (error) => toast.error(error.message || "Could not update POD status.")
  });

  function markCleared(trip) {
    if (window.confirm(`Mark the balance for ${trip.tripNumber} as cleared? This will prevent further edits.`)) {
      clearBalance.mutate(trip._id);
    }
  }

  return (
    <div className="page">
      <div className="page-heading">
        <div><p className="eyebrow">Receivables</p><h1>Transporter Balances</h1></div>
      </div>
      <p className="financial-explainer">Remaining transporter balance is my freight after commission minus advance received. Cleared balances remain visible but cannot be edited.</p>
      <section className="balance-filter-card">
        <label htmlFor="balance-transporter">Select transporter</label>
        <select
          id="balance-transporter"
          value={selectedTransporter}
          onChange={(event) => setSelectedTransporter(event.target.value)}
          disabled={tripsQuery.isLoading || transportersQuery.isLoading || !transporters.length}
        >
          <option value="">{tripsQuery.isLoading || transportersQuery.isLoading ? "Loading transporters..." : "Choose a transporter"}</option>
          {transporters.map((transporter) => (
            <option value={transporter.key} key={transporter.key}>
            {transporter.name} · {transporter.tripCount} {transporter.tripCount === 1 ? "trip" : "trips"}
            </option>
          ))}
        </select>
      </section>
      <div className="balance-status-tabs" role="group" aria-label="Balance status">
        <button type="button" className={balanceStatus === "pending" ? "active" : ""} onClick={() => setBalanceStatus("pending")}>Pending</button>
        <button type="button" className={balanceStatus === "cleared" ? "active" : ""} onClick={() => setBalanceStatus("cleared")}>Cleared</button>
      </div>

      {tripsQuery.isError || transportersQuery.isError ? (
        <section className="empty-panel"><h2>Balances could not be loaded</h2><p>{tripsQuery.error?.message || transportersQuery.error?.message}</p></section>
      ) : !tripsQuery.isLoading && !transportersQuery.isLoading && !transporters.length ? (
        <section className="empty-panel"><Wallet size={36} /><h2>No transporter balances yet</h2><p>Add a transporter, then select them while creating a trip to track outstanding balances.</p></section>
      ) : selectedTransporter ? (
        <>
          <div className="balance-total">
            <span>{balanceStatus === "pending" ? "Outstanding transporter balance" : "Cleared transporter balance"}</span>
            <strong>{formatRupees(centsToMoney(totalBalance))}</strong>
            <small>{selectedTrips.length} {selectedTrips.length === 1 ? "trip" : "trips"}</small>
          </div>
          {selectedTrips.length ? (
            <div className="table-panel">
              <table className="trips-table">
                <thead><tr><th>Trip / Date</th><th>Route</th><th>Vehicle</th><th>Remaining balance</th><th>Status</th><th>POD Status</th><th>Actions</th></tr></thead>
                <tbody>{selectedTrips.map((trip) => {
                  const cleared = balanceStatus === "cleared";
                  return (
                    <tr key={trip._id} className={cleared ? "balance-cleared-row" : ""}>
                      <td><strong>{trip.tripNumber}</strong><small>{formatTripDate(trip.tripDate)}</small></td>
                      <td><TripRouteSummary trip={trip} /></td>
                      <td>{trip.vehicleId?.registrationNumber || "Vehicle unavailable"}</td>
                      <td className="balance-due">{cleared ? formatRupees("0") : formatRupees(centsToMoney(calculateTripBalanceCents(trip)))}</td>
                      <td><span className={`balance-state ${cleared ? "cleared" : "pending"}`}>{cleared ? "Cleared" : "Pending"}</span></td>
                      <td><select value={trip.podStatus === "delivered" ? "delivered" : "pending"} disabled={updatePod.isPending} onChange={(event) => updatePod.mutate({ tripId: trip._id, podStatus: event.target.value })}><option value="pending">Pending</option><option value="delivered">Delivered</option></select></td>
                      <td><div className="trip-actions">
                        {!cleared && <>
                          <button className="icon-action" aria-label={`Edit balance ${trip.tripNumber}`} title="Edit pending trip" onClick={() => setEditingTrip(trip)}><Pencil size={16} /></button>
                          <button className="secondary-button balance-clear-button" disabled={clearBalance.isPending} onClick={() => markCleared(trip)}>Mark cleared</button>
                        </>}
                        {cleared && <span className="balance-locked">Settled · editing disabled</span>}
                      </div></td>
                    </tr>
                  );
                })}</tbody>
              </table>
            </div>
          ) : (
            <section className="empty-panel"><h2>No {balanceStatus} balances for this transporter</h2><p>Cancelled trips are not included.</p></section>
          )}
        </>
      ) : null}
      {editingTrip && <TripFormModal trip={editingTrip} onClose={() => setEditingTrip(null)} />}
    </div>
  );
}

function TripFormModal({ trip = null, onClose }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const editing = Boolean(trip);
  const [error, setError] = useState("");
  const hasSavedLegCommission = trip?.routeLegs?.some((leg) => moneyInCents(leg.transporterCommission) > 0n) || false;
  const [form, setForm] = useState(() => ({
    vehicleId: typeof trip?.vehicleId === "object" ? trip.vehicleId?._id : trip?.vehicleId || "",
    driverId: typeof trip?.driverId === "object" ? trip.driverId?._id : trip?.driverId || "",
    transporterId: typeof trip?.transporterId === "object" ? trip.transporterId?._id : trip?.transporterId || "",
    tripDate: trip?.tripDate ? new Date(trip.tripDate).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10),
    routeLegs: trip?.routeLegs?.length
      ? trip.routeLegs.map((leg, index) => ({
          sourceLocation: leg.sourceLocation || "",
          destinationLocation: leg.destinationLocation || "",
          totalFreight: decimalString(leg.totalFreight),
          advance: decimalString(leg.advance),
          dieselExpense: decimalString(leg.dieselExpense),
          fastagRecharge: decimalString(leg.fastagRecharge),
          driverExpense: decimalString(leg.driverExpense),
          extraExpense: decimalString(leg.extraExpense),
          transporterCommission: decimalString(hasSavedLegCommission
            ? leg.transporterCommission
            : index === 0 ? trip?.transporterCommission : leg.transporterCommission)
        }))
      : [{
          sourceLocation: trip?.sourceLocation || "",
          destinationLocation: trip?.destinationLocation || "",
          totalFreight: decimalString(trip?.totalFreight),
          advance: decimalString(trip?.advance),
          dieselExpense: decimalString(trip?.dieselExpense),
          fastagRecharge: decimalString(trip?.fastagRecharge),
          driverExpense: decimalString(trip?.driverExpense),
          extraExpense: decimalString(trip?.extraExpense),
          transporterCommission: decimalString(trip?.transporterCommission)
        }],
    transporterName: typeof trip?.transporterId === "object" && trip.transporterId
      ? formatTransporterLabel(trip.transporterId)
      : trip?.transporterName || "",
    podStatus: normalizePodStatus(trip?.podStatus),
    tripStatus: trip?.tripStatus || "completed"
  }));
  const vehicles = useQuery({
    queryKey: ["vehicles", "trip-form"],
    queryFn: () => api("/vehicles?limit=100")
  });
  const transporters = useQuery({
    queryKey: ["transporters", "trip-form"],
    queryFn: () => api("/transporters")
  });
  const drivers = useQuery({
    queryKey: ["drivers", "trip-form"],
    queryFn: () => api("/drivers?status=active")
  });
  const saveTrip = useMutation({
    mutationFn: (data) => api(editing ? `/trips/${trip._id}` : "/trips", {
      method: editing ? "PATCH" : "POST",
      body: JSON.stringify(data)
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["trips"] });
      toast.success(editing ? "Trip updated successfully." : "Trip added successfully.");
      onClose();
    },
    onError: (saveError) => setError(saveError.message || "Could not save this trip.")
  });

  function updateField(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  function updateLegField(index, event) {
    const { name, value } = event.target;
    setForm((current) => ({
      ...current,
      routeLegs: current.routeLegs.map((leg, legIndex) =>
        legIndex === index ? { ...leg, [name]: value } : leg
      )
    }));
  }

  function addRouteLeg() {
    setForm((current) => {
      const previousLeg = current.routeLegs[current.routeLegs.length - 1];
      return {
        ...current,
        routeLegs: [...current.routeLegs, {
          ...createEmptyTripLeg(),
          sourceLocation: previousLeg?.destinationLocation || ""
        }]
      };
    });
  }

  function removeRouteLeg(index) {
    setForm((current) => ({
      ...current,
      routeLegs: current.routeLegs.filter((_, legIndex) => legIndex !== index)
    }));
  }

  function selectTransporter(event) {
    const { value } = event.target;
    if (value === "legacy") {
      setForm((current) => ({ ...current, transporterId: "" }));
      return;
    }
    const selected = transporters.data?.find((transporter) => transporter._id === value);
    setForm((current) => ({
      ...current,
      transporterId: selected?._id || "",
      transporterName: selected ? formatTransporterLabel(selected) : ""
    }));
  }

  function submit(event) {
    event.preventDefault();
    setError("");
    if (!form.vehicleId) {
      setError("Select a vehicle before saving the trip.");
      return;
    }
    if (!form.transporterId && !form.transporterName) {
      setError("Add and select a transporter before saving the trip.");
      return;
    }
    if (!form.routeLegs.length || form.routeLegs.some((leg) => !leg.sourceLocation.trim() || !leg.destinationLocation.trim())) {
      setError("Enter both locations for every route leg.");
      return;
    }
    if (form.routeLegs.some((leg) => moneyInCents(leg.advance) > moneyInCents(leg.totalFreight))) {
      setError("Advance cannot be greater than freight for any route leg.");
      return;
    }
    const totalFreight = sumTripLegAmount(form.routeLegs, "totalFreight");
    const advance = sumTripLegAmount(form.routeLegs, "advance");
    saveTrip.mutate({
      ...form,
      sourceLocation: form.routeLegs[0].sourceLocation.trim(),
      destinationLocation: form.routeLegs[form.routeLegs.length - 1].destinationLocation.trim(),
      routeLegs: form.routeLegs.map((leg) => ({
        ...leg,
        sourceLocation: leg.sourceLocation.trim(),
        destinationLocation: leg.destinationLocation.trim()
      })),
      totalFreight,
      advance,
      balanceFreight: balance,
      dieselExpense: sumTripLegAmount(form.routeLegs, "dieselExpense"),
      fastagRecharge: sumTripLegAmount(form.routeLegs, "fastagRecharge"),
      driverExpense: sumTripLegAmount(form.routeLegs, "driverExpense"),
      extraExpense: sumTripLegAmount(form.routeLegs, "extraExpense"),
      transporterCommission: sumTripLegAmount(form.routeLegs, "transporterCommission")
    });
  }

  const totalFreight = sumTripLegAmount(form.routeLegs, "totalFreight");
  const advance = sumTripLegAmount(form.routeLegs, "advance");
  const transporterCommission = sumTripLegAmount(form.routeLegs, "transporterCommission");
  const myFreight = centsToMoney(moneyInCents(totalFreight) - moneyInCents(transporterCommission));
  const expenseFields = ["dieselExpense", "driverExpense", "fastagRecharge", "extraExpense"];
  const totalExpenses = centsToMoney(
    expenseFields.reduce((total, field) => total + moneyInCents(sumTripLegAmount(form.routeLegs, field)), 0n)
  );
  const netProfitCents = moneyInCents(myFreight) - moneyInCents(totalExpenses);
  const netProfit = centsToMoney(netProfitCents);
  const balance = centsToMoney(
    moneyInCents(myFreight) - moneyInCents(advance)
  );
  const tripLegs = form.routeLegs;
  const hasVehicles = vehicles.data?.length > 0;
  const hasTransporters = transporters.data?.length > 0;
  const transporterSelection = form.transporterId || (form.transporterName ? "legacy" : "");

  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="trip-modal" role="dialog" aria-modal="true" aria-labelledby="trip-modal-title">
        <header className="trip-modal-header">
          <div><p className="eyebrow">{editing ? "Update record" : "New trip record"}</p><h2 id="trip-modal-title">{editing ? "Edit Trip" : "Quick Add Trip"}</h2></div>
          <button type="button" className="modal-close" aria-label="Close form" onClick={onClose}><X size={20} /></button>
        </header>
        {vehicles.isError && <div className="form-error">Could not load vehicles: {vehicles.error.message}</div>}
        {transporters.isError && <div className="form-error">Could not load transporters: {transporters.error.message}</div>}
        {drivers.isError && <div className="form-error">Could not load drivers: {drivers.error.message}</div>}
        {!vehicles.isLoading && !vehicles.isError && !hasVehicles && (
          <div className="trip-form-notice">Add a vehicle first in Vehicles before creating a trip.</div>
        )}
        {!transporters.isLoading && !transporters.isError && !hasTransporters && !form.transporterName && (
          <div className="trip-form-notice">Add a transporter first in <Link to="/parties" onClick={onClose}>Transporters</Link>.</div>
        )}
        <form className="trip-form" onSubmit={submit}>
          <div className="trip-form-grid">
            <label>Vehicle number<select name="vehicleId" value={form.vehicleId} onChange={updateField} required>
              <option value="">Select vehicle</option>
              {vehicles.data?.map((vehicle) => <option value={vehicle._id} key={vehicle._id}>{vehicle.registrationNumber} · {vehicle.vehicleType}</option>)}
            </select></label>
            <label>Driver (optional)<select name="driverId" value={form.driverId} onChange={updateField}>
              <option value="">No driver selected</option>
              {form.driverId && !drivers.data?.some((driver) => driver._id === form.driverId) && (
                <option value={form.driverId}>{trip?.driverId?.fullName || "Previously assigned driver"}</option>
              )}
              {drivers.data?.map((driver) => <option value={driver._id} key={driver._id}>{driver.fullName}</option>)}
            </select></label>
            <label>Trip date<input type="date" name="tripDate" value={form.tripDate} onChange={updateField} required /></label>
            <label className="trip-form-wide">Transporter<select name="transporterId" value={transporterSelection} onChange={selectTransporter} required disabled={transporters.isLoading || transporters.isError}>
              <option value="">Select transporter</option>
              {form.transporterName && !form.transporterId && <option value="legacy">{form.transporterName} (previous trip record)</option>}
              {transporters.data?.map((transporter) => (
                <option value={transporter._id} key={transporter._id}>
                  {formatTransporterLabel(transporter)} · {transporter.mobile}
                </option>
              ))}
            </select></label>
          </div>

          <div className="trip-section-title">Route legs &amp; leg-wise amounts</div>
          <div className="trip-leg-list">
            {tripLegs.map((leg, index) => (
              <section className="trip-leg-card" key={index}>
                <div className="trip-leg-heading">
                  <strong>Leg {index + 1}</strong>
                  {tripLegs.length > 1 && <button type="button" className="trip-remove-leg" onClick={() => removeRouteLeg(index)}>Remove</button>}
                </div>
                <div className="trip-form-grid">
                  <label>From<input name="sourceLocation" value={leg.sourceLocation} onChange={(event) => updateLegField(index, event)} placeholder="e.g. Delhi" maxLength={120} required /></label>
                  <label>To<input name="destinationLocation" value={leg.destinationLocation} onChange={(event) => updateLegField(index, event)} placeholder="e.g. Jaipur" maxLength={120} required /></label>
                </div>
                <div className="trip-form-grid trip-money-grid">
                  <MoneyField label="Freight" name="totalFreight" value={leg.totalFreight} onChange={(event) => updateLegField(index, event)} />
                  <MoneyField label="Advance" name="advance" value={leg.advance} onChange={(event) => updateLegField(index, event)} />
                  <MoneyField label="Diesel" name="dieselExpense" value={leg.dieselExpense} onChange={(event) => updateLegField(index, event)} />
                  <MoneyField label="FASTag recharge" name="fastagRecharge" value={leg.fastagRecharge} onChange={(event) => updateLegField(index, event)} />
                  <MoneyField label="Driver expense" name="driverExpense" value={leg.driverExpense} onChange={(event) => updateLegField(index, event)} />
                  <MoneyField label="Extra expense" name="extraExpense" value={leg.extraExpense} onChange={(event) => updateLegField(index, event)} />
                  <MoneyField label="Transporter commission" name="transporterCommission" value={leg.transporterCommission} onChange={(event) => updateLegField(index, event)} />
                </div>
              </section>
            ))}
          </div>
          <button type="button" className="secondary-button trip-add-leg" onClick={addRouteLeg}>+ Add route leg</button>

          <div className="trip-section-title">Trip totals</div>
          <div className="trip-form-grid trip-money-grid">
            <label>Total freight<input value={totalFreight} readOnly /></label>
            <label>My total freight<input value={formatRupees(myFreight)} readOnly /><small>Freight less transporter commission</small></label>
            <label>Total expenses<input value={formatRupees(totalExpenses)} readOnly /><small>Diesel, driver, FASTag and extra expenses</small></label>
            <label className="trip-profit-field">Net profit<input className={netProfitCents < 0n ? "trip-profit-negative" : "trip-profit-positive"} value={formatRupees(netProfit)} readOnly /><small>My total freight less trip expenses</small></label>
            <label>Total advance<input value={advance} readOnly /></label>
            <label>Remaining transporter balance<input value={formatRupees(balance)} readOnly aria-describedby="balance-help" /><small id="balance-help">My total freight less advance received</small></label>
          </div>

          <div className="trip-form-grid trip-status-grid">
            <label>POD status<select name="podStatus" value={form.podStatus} onChange={updateField}>
              <option value="pending">Pending</option><option value="delivered">Delivered</option>
            </select></label>
            <label>Trip status<select name="tripStatus" value={form.tripStatus} onChange={updateField}>
              <option value="planned">Planned</option><option value="in_progress">In progress</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option>
            </select></label>
          </div>
          {error && <div className="form-error">{error}</div>}
          <footer className="trip-modal-actions">
            <button type="button" className="secondary-button" onClick={onClose}>Cancel</button>
            <button type="submit" className="primary-button" disabled={saveTrip.isPending || vehicles.isLoading || !hasVehicles || transporters.isLoading || transporters.isError || (!hasTransporters && !form.transporterName)}>
              {saveTrip.isPending ? "Saving..." : editing ? "Save Changes" : "Save Trip"}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}

function MoneyField({ label, name, value, onChange }) {
  return <label>{label} (₹)<input type="number" min="0" max="999999999999.99" step="0.01" name={name} value={value} onChange={onChange} required /></label>;
}

function decimalString(value) {
  if (value == null) return "0.00";
  if (typeof value === "object" && value.$numberDecimal) return value.$numberDecimal;
  return String(value);
}

function moneyInCents(value) {
  const text = String(decimalString(value) || "0");
  const negative = text.startsWith("-");
  const [units = "0", fraction = ""] = (negative ? text.slice(1) : text).split(".");
  try {
    const cents = BigInt(units || "0") * 100n + BigInt((fraction + "00").slice(0, 2));
    return negative ? -cents : cents;
  } catch {
    return 0n;
  }
}

function centsToMoney(cents) {
  const isNegative = cents < 0n;
  const absolute = isNegative ? -cents : cents;
  const units = absolute / 100n;
  const fraction = String(absolute % 100n).padStart(2, "0");
  return `${isNegative ? "-" : ""}${units}.${fraction}`;
}

function formatRupees(value) {
  const amount = decimalString(value);
  const cents = moneyInCents(amount);
  const negative = cents < 0n;
  const absolute = negative ? -cents : cents;
  const units = absolute / 100n;
  const fraction = String(absolute % 100n).padStart(2, "0");
  return `${negative ? "-₹" : "₹"}${units.toLocaleString("en-IN")}.${fraction}`;
}

function sumTripExpenses(trip) {
  return centsToMoney(tripExpenseCents(trip));
}

function tripExpenseCents(trip) {
  return tripOperatingExpenseCents(trip) + tripCommissionCents(trip);
}

function tripOperatingExpenseCents(trip) {
  const fields = ["dieselExpense", "fastagRecharge", "driverExpense", "extraExpense"];
  return Array.isArray(trip.routeLegs) && trip.routeLegs.length
    ? trip.routeLegs.reduce((total, leg) =>
      total + fields.reduce((legTotal, field) => legTotal + moneyInCents(leg[field]), 0n), 0n)
    : fields.reduce((total, field) => total + moneyInCents(trip[field]), 0n);
}

function tripCommissionCents(trip) {
  if (!Array.isArray(trip.routeLegs) || !trip.routeLegs.length) {
    return moneyInCents(trip.transporterCommission);
  }
  const legCommission = trip.routeLegs.reduce(
    (total, leg) => total + moneyInCents(leg.transporterCommission),
    0n
  );
  return legCommission > 0n ? legCommission : moneyInCents(trip.transporterCommission);
}

function tripFreightCents(trip) {
  return Array.isArray(trip.routeLegs) && trip.routeLegs.length
    ? trip.routeLegs.reduce((total, leg) => total + moneyInCents(leg.totalFreight), 0n)
    : moneyInCents(trip.totalFreight);
}

function tripAdvanceCents(trip) {
  return Array.isArray(trip.routeLegs) && trip.routeLegs.length
    ? trip.routeLegs.reduce((total, leg) => total + moneyInCents(leg.advance), 0n)
    : moneyInCents(trip.advance);
}

function calculateTripProfitCents(trip) {
  return tripFreightCents(trip) -
    tripCommissionCents(trip) -
    tripOperatingExpenseCents(trip);
}

function calculateTripBalanceCents(trip) {
  return tripFreightCents(trip) -
    tripCommissionCents(trip) -
    tripAdvanceCents(trip);
}

function sumTripFinancials(trips) {
  return trips.reduce((totals, trip) => {
    if (trip.tripStatus === "cancelled") return totals;
    const income = tripFreightCents(trip);
    const expenses = tripExpenseCents(trip);
    return {
      income: totals.income + income,
      expenses: totals.expenses + expenses,
      profit: totals.profit + calculateTripProfitCents(trip),
      tripCount: totals.tripCount + 1
    };
  }, { income: 0n, expenses: 0n, profit: 0n, tripCount: 0 });
}

function createEmptyTripLeg() {
  return {
    sourceLocation: "",
    destinationLocation: "",
    totalFreight: "0.00",
    advance: "0.00",
    dieselExpense: "0.00",
    fastagRecharge: "0.00",
    driverExpense: "0.00",
    extraExpense: "0.00",
    transporterCommission: "0.00"
  };
}

function sumTripLegAmount(routeLegs, field) {
  return centsToMoney(routeLegs.reduce((total, leg) => total + moneyInCents(leg[field]), 0n));
}

function formatTripRoute(trip) {
  const legs = getTripRouteLegs(trip);
  const stops = [];
  legs.forEach((leg) => {
    const source = String(leg.sourceLocation || "").trim();
    const destination = String(leg.destinationLocation || "").trim();
    if (source && stops[stops.length - 1]?.toLocaleLowerCase() !== source.toLocaleLowerCase()) {
      stops.push(source);
    }
    if (destination && stops[stops.length - 1]?.toLocaleLowerCase() !== destination.toLocaleLowerCase()) {
      stops.push(destination);
    }
  });
  return stops.join(" → ") || "Route unavailable";
}

function getTripRouteLegs(trip) {
  return Array.isArray(trip.routeLegs) && trip.routeLegs.length
    ? trip.routeLegs
    : [{ sourceLocation: trip.sourceLocation, destinationLocation: trip.destinationLocation }];
}

function getTripRouteKey(trip) {
  const route = formatTripRoute(trip);
  return route === "Route unavailable" ? "" : route.toLocaleLowerCase();
}

function getTripVehicleId(trip) {
  return typeof trip.vehicleId === "object" ? trip.vehicleId?._id : trip.vehicleId;
}

function getTripDriverId(trip) {
  return typeof trip.driverId === "object" ? trip.driverId?._id : trip.driverId;
}

function tripCategoryCents(trip, field) {
  if (!Array.isArray(trip.routeLegs) || !trip.routeLegs.length) return moneyInCents(trip[field]);
  const legTotal = trip.routeLegs.reduce((total, leg) => total + moneyInCents(leg[field]), 0n);
  return field === "transporterCommission" && legTotal === 0n
    ? moneyInCents(trip[field])
    : legTotal;
}

function formatTripEndpoints(trip) {
  const legs = getTripRouteLegs(trip);
  const start = String(legs[0]?.sourceLocation || "").trim();
  const end = String(legs[legs.length - 1]?.destinationLocation || "").trim();
  return start && end ? `${start} - ${end}` : "Route unavailable";
}

function TripRouteSummary({ trip }) {
  const legs = getTripRouteLegs(trip);
  const fullRoute = formatTripRoute(trip);
  return (
    <div className="trip-route-summary" title={fullRoute} aria-label={`Route: ${fullRoute}`}>
      <strong>{formatTripEndpoints(trip)}</strong>
      <small>{legs.length} {legs.length === 1 ? "leg" : "legs"}</small>
    </div>
  );
}

async function fetchAllTrips() {
  const allTrips = [];
  let page = 1;
  let batch;
  do {
    batch = await api(`/trips?limit=100&page=${page}`);
    allTrips.push(...batch);
    page += 1;
  } while (batch.length === 100);
  return allTrips;
}

function dateKey(value) {
  const date = value instanceof Date ? value : new Date(value);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function normalizeTransporterName(value) {
  return String(value || "").trim().replace(/\s+/g, " ").toLocaleLowerCase();
}

function formatTransporterLabel(transporter) {
  return `${transporter.transportName} — ${transporter.transporterName}`;
}

function getTripTransporterLabel(trip) {
  if (trip.transporterId && typeof trip.transporterId === "object" && trip.transporterId.transportName) {
    return formatTransporterLabel(trip.transporterId);
  }
  return trip.transporterName || "Transporter unavailable";
}

function getTripTransporterKey(trip) {
  const transporterId = typeof trip.transporterId === "object"
    ? trip.transporterId?._id
    : trip.transporterId;
  if (transporterId) return `id:${transporterId}`;
  const name = normalizeTransporterName(trip.transporterName);
  return name ? `name:${name}` : "";
}

function getTransporters(trips, savedTransporters = []) {
  const byName = new Map(savedTransporters.map((transporter) => {
    const key = `id:${transporter._id}`;
    return [key, {
      key,
      name: formatTransporterLabel(transporter),
      mobile: transporter.mobile || "",
      tripCount: 0
    }];
  }));
  trips.forEach((trip) => {
    const name = getTripTransporterLabel(trip);
    const key = getTripTransporterKey(trip);
    if (!key) return;
    const existing = byName.get(key) || {
      key,
      name,
      mobile: trip.transporterId && typeof trip.transporterId === "object" ? trip.transporterId.mobile || "" : "",
      tripCount: 0
    };
    existing.tripCount += 1;
    byName.set(key, existing);
  });
  return [...byName.values()].sort((first, second) => first.name.localeCompare(second.name));
}

function normalizePodStatus(status) {
  return status === "delivered" || status === "received" ? "delivered" : "pending";
}

function formatTripDate(value) {
  return new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function podLabel(status) {
  if (status === "delivered" || status === "received") return "Delivered";
  if (status === "not_required") return "Not required";
  return "Pending";
}

function DriversPage() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingDriver, setEditingDriver] = useState(null);
  const [viewingDriver, setViewingDriver] = useState(null);
  const vehicles = useQuery({ queryKey: ["vehicles", "driver-assignment"], queryFn: () => api("/vehicles?limit=100") });
  const drivers = useQuery({
    queryKey: ["drivers", search, status],
    queryFn: () => api(`/drivers?${new URLSearchParams({
      ...(search ? { search } : {}),
      ...(status ? { status } : {})
    }).toString()}`)
  });

  function openForm(driver = null) {
    setEditingDriver(driver);
    setShowForm(true);
  }

  return (
    <div className="page">
      <div className="page-heading">
        <div><p className="eyebrow">People</p><h1>Drivers</h1></div>
        <button className="primary-button" onClick={() => openForm()}>+ Add driver</button>
      </div>
      <div className="directory-filter-row">
        <label className="trip-search"><Search size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search driver name or contact number" /></label>
        <label>Status<select value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="">All drivers</option><option value="active">Active</option><option value="inactive">Inactive</option>
        </select></label>
        <span>{drivers.data?.length ?? 0} drivers</span>
      </div>
      {drivers.isLoading ? <div className="panel">Loading drivers...</div> : drivers.isError ? (
        <section className="empty-panel"><h2>Drivers could not be loaded</h2><p>{drivers.error.message}</p><button className="secondary-button" onClick={() => drivers.refetch()}>Try again</button></section>
      ) : drivers.data?.length ? (
        <div className="table-panel">
          <table>
            <thead><tr><th>Driver</th><th>Contact</th><th>Joining Date</th><th>Salary</th><th>Assigned Vehicle</th><th>Status</th><th>Documents</th><th>Action</th></tr></thead>
            <tbody>{drivers.data.map((driver) => (
              <tr key={driver._id}>
                <td><strong>{driver.fullName}</strong></td>
                <td>{driver.mobile}</td>
                <td>{toDateInput(driver.joiningDate) || "—"}</td>
                <td>{formatRupees(decimalString(driver.salaryAmount) || "0")}</td>
                <td>{driver.assignedVehicleId?.registrationNumber || vehicles.data?.find((vehicle) => vehicle._id === (typeof driver.assignedVehicleId === "object" ? driver.assignedVehicleId?._id : driver.assignedVehicleId))?.registrationNumber || "—"}</td>
                <td><span className={`status ${driver.status}`}>{driver.status}</span></td>
                <td>{driver.documentsUploaded || 0} uploaded</td>
                <td><div className="trip-actions">
                  <button className="icon-action" aria-label={`View ${driver.fullName}`} title="View driver details" onClick={() => setViewingDriver(driver)}><Eye size={16} /></button>
                  <button className="icon-action" aria-label={`Edit ${driver.fullName}`} title="Edit driver and documents" onClick={() => openForm(driver)}><Pencil size={16} /></button>
                </div></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : (
        <section className="empty-panel"><UserRound size={36} /><h2>{search || status ? "No drivers match these filters" : "No drivers saved yet"}</h2><p>{search || status ? "Try another name, phone number or status." : "Add driver details and keep their identity and driving documents together."}</p>{!search && !status && <button className="primary-button" onClick={() => openForm()}>Add first driver</button>}</section>
      )}
      {showForm && <DriverFormModal driver={editingDriver} onClose={() => { setShowForm(false); setEditingDriver(null); }} />}
      {viewingDriver && <DriverDetailsModal driver={viewingDriver} onClose={() => setViewingDriver(null)} />}
    </div>
  );
}

function DriverDetailsModal({ driver, onClose }) {
  const details = useQuery({
    queryKey: ["drivers", driver._id],
    queryFn: () => api(`/drivers/${driver._id}`)
  });
  const current = details.data || driver;
  const documents = [
    { label: "PAN card", image: current.panCardImage },
    { label: "Aadhaar card", image: current.aadhaarCardImage },
    { label: "Driving license", image: current.drivingLicenseImage }
  ];

  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="trip-modal driver-modal" role="dialog" aria-modal="true" aria-labelledby="driver-details-title">
        <header className="trip-modal-header">
          <div><p className="eyebrow">Driver record</p><h2 id="driver-details-title">{current.fullName}</h2></div>
          <button type="button" className="modal-close" aria-label="Close driver details" onClick={onClose}><X size={20} /></button>
        </header>
        {details.isLoading ? <div className="panel driver-details-message">Loading driver details...</div> : details.isError ? (
          <div className="driver-details-message">
            <div className="form-error" role="alert">{details.error.message || "Could not load driver details."}</div>
            <button type="button" className="secondary-button" onClick={() => details.refetch()}>Try again</button>
          </div>
        ) : (
          <div className="driver-details">
            <div className="driver-details-grid">
              <div><span>Contact number</span><strong>{current.mobile || "Not provided"}</strong></div>
              <div><span>Status</span><strong><span className={`status ${current.status}`}>{current.status || "Unknown"}</span></strong></div>
              <div className="driver-details-address"><span>Address</span><strong>{current.address || "Not provided"}</strong></div>
            </div>
            <div className="driver-documents-heading"><h3>Identity &amp; driving documents</h3></div>
            <div className="driver-details-documents">
              {documents.map(({ label, image }) => (
                <section className="driver-detail-document" key={label}>
                  <strong>{label}</strong>
                  {image
                    ? <>
                        <a href={image} target="_blank" rel="noreferrer" aria-label={`Open ${label} image`}>
                          <img src={image} alt={`${current.fullName} ${label}`} />
                        </a>
                        <a
                          className="driver-document-download"
                          href={image}
                          download={`${label.toLocaleLowerCase().replace(/\s+/g, "-")}.${getDocumentExtension(image)}`}
                        >Download</a>
                      </>
                    : <div className="document-empty">No photo uploaded</div>}
                </section>
              ))}
            </div>
            <div className="driver-detail-actions">
              <button type="button" className="secondary-button" onClick={onClose}>Close</button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

function getDocumentExtension(image) {
  const mimeType = image.match(/^data:image\/(jpeg|png|webp);/i)?.[1]?.toLocaleLowerCase();
  return mimeType === "jpeg" ? "jpg" : mimeType || "jpg";
}

function DriverFormModal({ driver, onClose }) {
  const isEditing = Boolean(driver?._id);
  const details = useQuery({
    queryKey: ["drivers", driver?._id],
    queryFn: () => api(`/drivers/${driver._id}`),
    enabled: isEditing
  });

  if (isEditing && details.isLoading) {
    return <div className="modal-backdrop"><section className="trip-modal"><div className="panel">Loading driver details...</div></section></div>;
  }
  if (isEditing && details.isError) {
    return <div className="modal-backdrop"><section className="trip-modal"><div className="form-error">{details.error.message}</div><button className="secondary-button" onClick={onClose}>Close</button></section></div>;
  }
  return <DriverFormFields key={driver?._id || "new-driver"} driver={details.data || null} onClose={onClose} />;
}

function DriverFormFields({ driver, onClose }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [documents, setDocuments] = useState(() => ({
    panCardImage: driver?.panCardImage || "",
    aadhaarCardImage: driver?.aadhaarCardImage || "",
    drivingLicenseImage: driver?.drivingLicenseImage || ""
  }));
  const [error, setError] = useState("");
  const vehicles = useQuery({ queryKey: ["vehicles", "driver-form"], queryFn: () => api("/vehicles?limit=100") });
  const saveDriver = useMutation({
    mutationFn: (data) => api(driver ? `/drivers/${driver._id}` : "/drivers", {
      method: driver ? "PATCH" : "POST",
      body: JSON.stringify(data)
    }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["drivers"] });
      toast.success(driver ? "Driver details updated." : "Driver added successfully.");
      onClose();
    },
    onError: (saveError) => {
      setError(saveError.message || "Could not save this driver.");
      toast.error(saveError.message || "Could not save this driver.");
    }
  });

  function updateDocument(name, value) {
    setDocuments((current) => ({ ...current, [name]: value }));
  }

  function submit(event) {
    event.preventDefault();
    setError("");
    const form = new FormData(event.currentTarget);
    saveDriver.mutate({
      fullName: String(form.get("fullName")).trim(),
      mobile: String(form.get("mobile")).trim(),
      address: String(form.get("address")).trim(),
      status: String(form.get("status")),
      joiningDate: String(form.get("joiningDate")),
      salaryAmount: Number(form.get("salaryAmount") || 0),
      assignedVehicleId: String(form.get("assignedVehicleId") || ""),
      ...documents
    });
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="trip-modal driver-modal" role="dialog" aria-modal="true" aria-labelledby="driver-form-title">
        <header className="trip-modal-header">
          <div><p className="eyebrow">Driver record</p><h2 id="driver-form-title">{driver ? "Edit driver" : "Add driver"}</h2></div>
          <button type="button" className="modal-close" aria-label="Close form" onClick={onClose}><X size={20} /></button>
        </header>
        <form className="driver-form" onSubmit={submit}>
          <div className="driver-form-grid">
            <label>Driver name<input name="fullName" defaultValue={driver?.fullName || ""} required minLength={2} maxLength={100} /></label>
            <label>Contact number<input name="mobile" type="tel" inputMode="numeric" pattern="[0-9]{10}" defaultValue={driver?.mobile || ""} required minLength={10} maxLength={10} title="Enter exactly 10 digits" /></label>
            <label className="driver-form-wide">Address<input name="address" defaultValue={driver?.address || ""} required maxLength={250} /></label>
            <label>Joining Date<input name="joiningDate" type="date" defaultValue={toDateInput(driver?.joiningDate)} required /></label>
            <label>Salary Amount<input name="salaryAmount" type="number" min="0" step="0.01" defaultValue={decimalString(driver?.salaryAmount) || "0"} /></label>
            <label>Assigned Vehicle<select name="assignedVehicleId" defaultValue={typeof driver?.assignedVehicleId === "object" ? driver.assignedVehicleId?._id : driver?.assignedVehicleId || ""}><option value="">Unassigned</option>{vehicles.data?.map((vehicle) => <option value={vehicle._id} key={vehicle._id}>{vehicle.registrationNumber}</option>)}</select></label>
            <label>Status<select name="status" defaultValue={driver?.status || "active"}><option value="active">Active</option><option value="inactive">Inactive</option></select></label>
          </div>
          <div className="driver-documents-heading"><h3>Identity & driving documents</h3><span>JPG, PNG or WebP · up to 512 KB each</span></div>
          <div className="document-upload-grid">
            <DriverDocumentUpload label="PAN card photo" value={documents.panCardImage} onChange={(value) => updateDocument("panCardImage", value)} onError={setError} />
            <DriverDocumentUpload label="Aadhaar card photo" value={documents.aadhaarCardImage} onChange={(value) => updateDocument("aadhaarCardImage", value)} onError={setError} />
            <DriverDocumentUpload label="Driving license photo" value={documents.drivingLicenseImage} onChange={(value) => updateDocument("drivingLicenseImage", value)} onError={setError} />
          </div>
          {error && <div className="form-error" role="alert">{error}</div>}
          <footer className="trip-modal-actions">
            <button type="button" className="secondary-button" onClick={onClose}>Cancel</button>
            <button className="primary-button" disabled={saveDriver.isPending}>{saveDriver.isPending ? "Saving..." : driver ? "Update driver" : "Save driver"}</button>
          </footer>
        </form>
      </section>
    </div>
  );
}

function DriverDocumentUpload({ label, value, onChange, onError }) {
  async function selectFile(event) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    onError("");
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      onError("Choose a JPG, PNG or WebP document photo.");
      input.value = "";
      return;
    }
    if (file.size > 512 * 1024) {
      onError(`${label} must be 512 KB or smaller.`);
      input.value = "";
      return;
    }
    try {
      const imageData = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error(`Could not read the ${label.toLocaleLowerCase()}.`));
        reader.readAsDataURL(file);
      });
      onChange(String(imageData));
    } catch (fileError) {
      onError(fileError.message);
    }
    input.value = "";
  }

  return (
    <div className="document-upload">
      <strong>{label}</strong>
      {value ? <img src={value} alt={label} /> : <div className="document-empty">No photo uploaded</div>}
      <div className="document-upload-actions">
        <label className="secondary-button business-card-upload"><Camera size={15} />{value ? "Replace" : "Upload"}<input type="file" accept="image/jpeg,image/png,image/webp" aria-label={`${value ? "Replace" : "Upload"} ${label}`} onChange={selectFile} /></label>
        {value && <button className="text-button" type="button" onClick={() => onChange("")}>Remove</button>}
      </div>
    </div>
  );
}

function ProfileSettings({ session }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [profileImage, setProfileImage] = useState(session.user?.profileImage || "");
  const [error, setError] = useState("");
  const updateProfile = useMutation({
    mutationFn: (profile) => api("/auth/profile", {
      method: "PATCH",
      body: JSON.stringify(profile)
    }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["session"] });
      setError("");
      toast.success("Profile settings updated successfully.");
    },
    onError: (saveError) => {
      setError(saveError.message || "Could not save your profile.");
      toast.error(saveError.message || "Could not save your profile.");
    }
  });

  async function selectProfileImage(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError("");
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Choose a JPG, PNG or WebP image.");
      event.target.value = "";
      return;
    }
    if (file.size > 512 * 1024) {
      setError("Your profile image must be 512 KB or smaller.");
      event.target.value = "";
      return;
    }
    try {
      const imageData = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error("Could not read the selected image."));
        reader.readAsDataURL(file);
      });
      setProfileImage(String(imageData));
    } catch (imageError) {
      setError(imageError.message);
    }
    event.target.value = "";
  }

  function submit(event) {
    event.preventDefault();
    setError("");
    const form = new FormData(event.currentTarget);
    updateProfile.mutate({
      name: String(form.get("name")).trim(),
      email: String(form.get("email")).trim(),
      mobile: String(form.get("mobile")).trim(),
      profileImage,
      businessName: String(form.get("businessName")).trim(),
      ownerName: String(form.get("ownerName")).trim(),
      address: String(form.get("address")).trim(),
      city: String(form.get("city")).trim(),
      state: String(form.get("state")).trim(),
      pinCode: String(form.get("pinCode")).trim(),
      gstin: String(form.get("gstin")).trim()
    });
  }

  return (
    <div className="page profile-page">
      <form className="profile-settings" onSubmit={submit}>
        <header className="profile-page-header">
          <div>
            <p className="eyebrow">ACCOUNT MANAGEMENT</p>
            <h1>Profile settings</h1>
            <p className="profile-page-subtitle">Keep your personal and transporter information up to date.</p>
          </div>
          <div className="profile-secure-note"><BadgeCheck size={18} /><span>Your profile is private</span></div>
        </header>

        <section className="profile-overview-card">
          <div className="profile-photo">
            {profileImage ? <img src={profileImage} alt="Profile preview" /> : <UserRound size={34} />}
          </div>
          <div className="profile-overview-info">
            <span className="profile-overline">YOUR ACCOUNT</span>
            <strong>{session.user?.name || "Your name"}</strong>
            <span className="profile-overview-business"><Building2 size={15} />{session.business?.name || "Transport business"}</span>
          </div>
          <div className="profile-photo-actions">
            <label className="secondary-button profile-upload">
              <Camera size={16} /> Upload photo
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={selectProfileImage} />
            </label>
            {profileImage && <button className="text-button" type="button" onClick={() => setProfileImage("")}>Remove photo</button>}
            <span>JPG, PNG or WebP · up to 512 KB</span>
          </div>
        </section>

        <div className="profile-content-grid">
          <section className="profile-section">
            <div className="profile-section-heading">
              <div className="profile-section-icon personal"><UserRound size={18} /></div>
              <div><h2>Personal details</h2><p>Your account contact information</p></div>
            </div>
            <div className="profile-fields">
              <label>
                <span className="profile-field-label">Full name</span>
                <span className="profile-input-wrap"><UserRound size={17} /><input name="name" defaultValue={session.user?.name || ""} required maxLength={100} placeholder="Enter your full name" /></span>
              </label>
              <label>
                <span className="profile-field-label">Email address</span>
                <span className="profile-input-wrap"><Mail size={17} /><input name="email" type="email" defaultValue={session.user?.email || ""} required maxLength={254} placeholder="you@example.com" /></span>
              </label>
              <label>
                <span className="profile-field-label">Phone number</span>
                <span className="profile-input-wrap"><Phone size={17} /><input name="mobile" type="tel" inputMode="numeric" pattern="[0-9]{10}" defaultValue={session.user?.mobile || ""} required minLength={10} maxLength={10} title="Enter exactly 10 digits" placeholder="Enter 10-digit phone number" /></span>
              </label>
            </div>
          </section>

          <section className="profile-section">
            <div className="profile-section-heading">
              <div className="profile-section-icon business"><Building2 size={18} /></div>
              <div><h2>Transporter details</h2><p>Your business identity and address</p></div>
            </div>
            <div className="profile-fields">
              <label>
                <span className="profile-field-label">Transport name</span>
                <span className="profile-input-wrap"><Building2 size={17} /><input name="businessName" defaultValue={session.business?.name || ""} required maxLength={120} placeholder="Enter transport name" /></span>
              </label>
              <label>
                <span className="profile-field-label">Owner name</span>
                <span className="profile-input-wrap"><UserRound size={17} /><input name="ownerName" defaultValue={session.business?.ownerName || ""} required maxLength={100} placeholder="Enter owner name" /></span>
              </label>
              <label className="profile-field-wide">
                <span className="profile-field-label">Business address</span>
                <span className="profile-input-wrap"><MapPin size={17} /><input name="address" defaultValue={session.business?.address || ""} maxLength={200} placeholder="Street address, area or landmark" /></span>
              </label>
              <label>
                <span className="profile-field-label">City</span>
                <span className="profile-input-wrap"><MapPin size={17} /><input name="city" defaultValue={session.business?.city || ""} maxLength={80} placeholder="City" /></span>
              </label>
              <label>
                <span className="profile-field-label">State</span>
                <span className="profile-input-wrap"><MapPin size={17} /><input name="state" defaultValue={session.business?.state || ""} maxLength={80} placeholder="State" /></span>
              </label>
              <label>
                <span className="profile-field-label">PIN code</span>
                <span className="profile-input-wrap"><Hash size={17} /><input name="pinCode" inputMode="numeric" pattern="[0-9]{6}" defaultValue={session.business?.pinCode || ""} maxLength={6} title="Enter a 6-digit PIN code" placeholder="Postal PIN code" /></span>
              </label>
              <label className="profile-field-wide">
                <span className="profile-field-label">GSTIN <span className="profile-optional">Optional</span></span>
                <span className="profile-input-wrap"><BadgeCheck size={17} /><input name="gstin" pattern="[A-Za-z0-9]{15}" defaultValue={session.business?.gstin || ""} maxLength={15} title="Enter a 15-character GSTIN" placeholder="Enter GST identification number" /></span>
              </label>
            </div>
          </section>
        </div>
        {error && <div className="form-error" role="alert">{error}</div>}
        <footer className="profile-savebar">
          <span>Your changes will appear in your sidebar and account profile.</span>
          <button className="primary-button" disabled={updateProfile.isPending}>
            {updateProfile.isPending ? "Saving changes..." : "Save changes"}
          </button>
        </footer>
      </form>
    </div>
  );
}

function AuthScreen() {
  const [mode, setMode] = useState("login");
  const [error, setError] = useState("");
  const queryClient = useQueryClient();
  const toast = useToast();

  async function submit(event) {
    event.preventDefault();
    setError("");
    const form = new FormData(event.currentTarget);
    const action = mode;
    const body = action === "login"
      ? { email: form.get("email"), password: form.get("password") }
      : {
          name: form.get("name"), email: form.get("email"), mobile: form.get("mobile"),
          password: form.get("password"), businessName: form.get("businessName"),
          ownerName: form.get("name")
        };
    try {
      const session = await api(`/auth/${action}`, { method: "POST", body: JSON.stringify(body) });
      if (action === "register") {
        await api("/auth/logout", { method: "POST" });
        queryClient.clear();
        queryClient.setQueryData(["session"], null);
        setMode("login");
        toast.success("Your account has been created. Please log in.");
      } else {
        queryClient.setQueryData(["session"], session);
        toast.success("You have logged in successfully.");
      }
    } catch (authError) {
      const message = authError instanceof Error ? authError.message : "Authentication failed";
      setError(message);
      toast.error(message);
    }
  }

  return (
    <div className="auth-layout">
      <div className="auth-mobile-header" aria-label="Transport Hisab">
        <div className="brand-mark"><Truck size={22} /></div>
        <div>
          <strong>Transport Hisab</strong>
          <span>Transport finance, simplified</span>
        </div>
      </div>
      <section className="auth-brand">
        <div className="brand-mark large"><Truck size={30} /></div>
        <div className="auth-brand-copy">
          <span className="auth-brand-kicker">Transport finance, simplified</span>
          <h1>Transport Hisab</h1>
          <p>One premium workspace for fleet operations, trip profits and business balances.</p>
        </div>
        <div className="auth-brand-features">
          <span><BadgeCheck size={17} /> Real-time trip margins</span>
          <span><BadgeCheck size={17} /> Fleet and party accounts</span>
          <span><BadgeCheck size={17} /> Clear financial overview</span>
        </div>
      </section>
      <section className="auth-card">
        <div className="auth-card-mark"><Truck size={24} /></div>
        <h2>{mode === "login" ? "Welcome back" : "Create your business"}</h2>
        <p className="auth-card-subtitle">{mode === "login" ? "Sign in to manage your transport business." : "Set up your workspace in a few simple steps."}</p>
        <form onSubmit={submit}>
          {mode === "register" && <>
            <label>Full name<input name="name" required minLength={2} maxLength={100} placeholder="Enter your full name" autoComplete="name" /></label>
            <label>Business name<input name="businessName" required minLength={2} maxLength={120} placeholder="Enter transport business name" autoComplete="organization" /></label>
            <label>Mobile number<input name="mobile" type="tel" inputMode="numeric" pattern="[0-9]{10}" required minLength={10} maxLength={10} title="Enter exactly 10 digits" placeholder="10-digit mobile number" autoComplete="tel" /></label>
          </>}
          <label>Email address<input name="email" type="email" required maxLength={254} placeholder="you@example.com" autoComplete="email" /></label>
          <label>Password<input name="password" type="password" required minLength={8} maxLength={128} placeholder={mode === "login" ? "Enter your password" : "Minimum 8 characters"} autoComplete={mode === "login" ? "current-password" : "new-password"} /></label>
          {error && <div className="form-error">{error}</div>}
          <button className="primary-button auth-submit" type="submit">{mode === "login" ? "Login" : "Create Account"}</button>
        </form>
        <button className="mode-switch" onClick={() => { setMode(mode === "login" ? "register" : "login"); setError(""); }}>
          {mode === "login" ? "New business? Create an account" : "Already registered? Login"}
        </button>
        <div className="auth-card-trust">
          <BadgeCheck size={15} />
          <span>Secure access for your transport business</span>
        </div>
      </section>
      <section className="auth-mobile-details" aria-label="Transport Hisab benefits">
        <div>
          <CircleDollarSign size={19} />
          <span><strong>Trip profits</strong><small>Track every earning</small></span>
        </div>
        <div>
          <Wallet size={19} />
          <span><strong>Clear balances</strong><small>Know what is due</small></span>
        </div>
        <div>
          <Truck size={19} />
          <span><strong>Fleet control</strong><small>Manage operations</small></span>
        </div>
      </section>
      <footer className="auth-mobile-footer">
        <p>Built for transport businesses that move every day.</p>
      </footer>
    </div>
  );
}
