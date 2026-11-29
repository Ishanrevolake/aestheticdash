"use client";
import { useEffect, useState } from "react";
import Image from "next/image";
import ThemeToggle from "./theme-toggle";
import Revenue from "./revenue";
import Products from "./products";
import Link from "./navigation-link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  CalendarDays,
  CalendarCheck,
  Users,
  Sparkles,
  Settings as SettingsIcon,
  LogOut,
  Plus,
  ArrowUpRight,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Menu,
  Clock,
  Check,
  X,
  Flower2,
  SlidersHorizontal,
  Banknote,
  Mail,
  Phone,
  MapPin,
  Pencil,
  Trash2,
} from "lucide-react";
import { getSupabase, configured } from "@/lib/supabase";
import { isStaffRole, canViewRevenue } from "@/lib/access";
import {
  today,
  dateLabel,
  timeLabel,
  money,
  initials,
  overlaps,
  shiftDate,
  shiftMonth,
} from "@/lib/utils";
import {
  type Data,
  type Table,
  type Appointment,
  type Customer,
  type Service,
  statuses,
} from "@/types";
import {
  Modal,
  ConfirmDialog,
  StatusBadge,
  SearchInput,
  EmptyState,
  Field,
  PasswordInput,
} from "./ui";
import {
  AppointmentForm,
  CustomerForm,
  ServiceForm,
  type Values,
} from "./forms";
import {
  appointmentItems,
  itemsLabel,
  itemsTotal,
} from "@/lib/appointment-items";
const nav = [
  ["Dashboard", "/", LayoutDashboard],
  ["Appointments & Sales", "/appointments", CalendarCheck],
  ["Calendar", "/calendar", CalendarDays],
  ["Customers", "/customers", Users],
  ["Services", "/services", Sparkles],
  ["Products", "/products", Banknote],
  ["Revenue", "/revenue", Banknote],
  ["Settings", "/settings", SettingsIcon],
] as const;
const blank: Data = {
  customers: [],
  services: [],
  products: [],
  appointments: [],
  business_settings: [],
};
type Editor = {
  table: "appointments" | "customers" | "services";
  record?: Appointment | Customer | Service;
  customerId?: string;
};
export default function Workspace() {
  const path = usePathname(),
    router = useRouter();
  const [data, setData] = useState<Data>(blank);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [user, setUser] = useState({ name: "", role: "" });
  const [mobile, setMobile] = useState(false);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [detail, setDetail] = useState<Appointment | null>(null);
  const [confirmation, setConfirmation] = useState<{
    title: string;
    run: () => Promise<void>;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [serviceFilter, setServiceFilter] = useState("");
  const [visitFilter, setVisitFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [calendarDate, setCalendarDate] = useState(today());
  const [view, setView] = useState("Week");
  const notify = (s: string) => setToast(s);
  async function reload() {
    setLoadError("");
    try {
      if (!configured) {
        setLoading(false);
        return;
      }
      const db = getSupabase();
      const {
        data: { user: authUser },
      } = await db.auth.getUser();
      if (!authUser) {
        router.replace("/login");
        setLoading(false);
        return;
      }
      const profile = await db
        .from("profiles")
        .select("full_name,role")
        .eq("id", authUser.id)
        .single();
      if (profile.error)
        throw new Error(
          "Your account needs a staff profile. Ask the center administrator to provision access.",
        );
      if (!isStaffRole(profile.data.role))
        throw new Error("Your account does not have an authorized staff role.");
      setUser({ name: profile.data.full_name, role: profile.data.role });
      const tables: Table[] = [
        "customers",
        "services",
        "products",
        "appointments",
        "business_settings",
      ];
      const results = await Promise.all(
        tables.map((t) => db.from(t).select("*")),
      );
      const next = { ...blank };
      results.forEach((r, i) => {
        if (r.error) throw r.error;
        Object.assign(next, { [tables[i]]: r.data });
      });
      setData(next);
    } catch (e) {
      setLoadError(
        e instanceof Error
          ? e.message
          : (e as { message: string }).message ||
              "Unable to load your workspace.",
      );
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    localStorage.removeItem("aurea-demo-v1");
    if (path !== "/login") void reload();
  }, []);
  useEffect(() => {
    if (path === "/revenue" && !loading && !canViewRevenue(user.role))
      router.replace("/");
  }, [path, loading, user.role, router]);
  useEffect(() => {
    setSearch("");
    setStatus("");
    setServiceFilter("");
    setVisitFilter("");
    setDateFilter("");
    setMobile(false);
  }, [path]);
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(""), 4500);
      return () => clearTimeout(t);
    }
  }, [toast]);
  async function save(table: Table, values: Values, id?: string) {
    const now = new Date().toISOString();
    const record = {
      ...values,
      id: id || crypto.randomUUID(),
      updated_at: now,
      ...(!id ? { created_at: now } : {}),
    };
    if (
      table === "appointments" &&
      overlaps(record as unknown as Appointment, data.appointments)
    )
      throw new Error(
        "This time overlaps another appointment. Choose a different start time.",
      );
    let saved = record;
    {
      const db = getSupabase();
      const result = id
        ? await db.from(table).update(values).eq("id", id).select().single()
        : await db.from(table).insert(record).select().single();
      if (result.error)
        throw new Error(
          result.error.code === "23P01"
            ? table === "services"
              ? "This duration would overlap an upcoming appointment. Adjust the bookings before changing the service duration."
              : "This time was just booked. Choose another time."
            : result.error.message,
        );
      saved = result.data;
    }
    setData((previous) => {
      const list = previous[table] as { id: string }[];
      const next = {
        ...previous,
        [table]: id
          ? list.map((r) => (r.id === id ? { ...r, ...saved } : r))
          : [...list, saved],
      };
      return next;
    });
    // Refresh booking end times changed by the service duration trigger.
    if (table === "services" && id && "duration_minutes" in values) {
      await reload();
    }
    return saved.id;
  }
  async function remove(table: Table, id: string) {
    if (
      table !== "appointments" &&
      data.appointments.some((a) =>
        table === "customers"
          ? a.customer_id === id
          : appointmentItems(a, data.services).some(
              (item) => item.service_id === id,
            ),
      )
    )
      throw new Error(
        "This record has appointment history. Keep it for your records; services can be deactivated.",
      );
    {
      const { error } = await getSupabase().from(table).delete().eq("id", id);
      if (error)
        throw new Error(
          error.code === "23503"
            ? "This record has appointment history and cannot be deleted."
            : error.message,
        );
    }
    setData((p) => {
      const next = { ...p, [table]: p[table].filter((r) => r.id !== id) };
      return next;
    });
    notify("Record deleted successfully.");
    setDetail(null);
    if (table === "customers") router.push("/customers");
  }
  function askDelete(table: Table, id: string) {
    setConfirmation({
      title: `Delete ${table === "business_settings" ? "settings" : table.slice(0, -1)}?`,
      run: () => remove(table, id),
    });
  }
  function newAppointment(customerId?: string) {
    setEditor({ table: "appointments", customerId });
  }
  const customer = (id: string | null) =>
    data.customers.find((c) => c.id === id);
  const service = (id: string | null) => data.services.find((s) => s.id === id);
  const appointments = [...data.appointments].sort((a, b) =>
    (a.appointment_date + a.start_time).localeCompare(
      b.appointment_date + b.start_time,
    ),
  );
  const todays = appointments.filter((a) => a.appointment_date === today());
  const upcoming = appointments.filter(
    (a) =>
      new Date(`${a.appointment_date}T${a.start_time}+05:30`).getTime() >=
        Date.now() && !["Completed", "Cancelled", "No Show"].includes(a.status),
  );
  const filtered = appointments.filter(
    (a) =>
      (!visitFilter ||
        (visitFilter === "sale" ? !a.service_id : !!a.service_id)) &&
      (!dateFilter || a.appointment_date === dateFilter) &&
      (!status || a.status === status) &&
      (!serviceFilter ||
        appointmentItems(a, data.services).some(
          (item) => item.service_id === serviceFilter,
        )) &&
      (!search ||
        `${customer(a.customer_id)?.full_name || "Walk-in customer"} ${customer(a.customer_id)?.phone}`
          .toLowerCase()
          .includes(search.toLowerCase())),
  );
  const activeNav = nav.find((n) =>
    n[1] === "/" ? path === "/" : path.startsWith(n[1]),
  );
  const selectedCustomer = path.startsWith("/customers/")
    ? customer(path.split("/")[2])
    : undefined;
  const settings = data.business_settings[0];
  function appointmentTable(items: Appointment[], showDate = false) {
    return items.length ? (
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>{showDate ? "Date & time" : "Time"}</th>
              <th>Customer</th>
              <th>Treatments / Products</th>
              <th>Duration</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {items.map((a) => (
              <tr key={a.id} onClick={() => setDetail(a)}>
                <td>
                  <strong>{timeLabel(a.start_time)}</strong>
                  <small>
                    {showDate
                      ? dateLabel(a.appointment_date)
                      : `to ${timeLabel(a.end_time)}`}
                  </small>
                </td>
                <td>
                  <div className="person">
                    <span className="avatar">
                      {initials(customer(a.customer_id)?.full_name || "?")}
                    </span>
                    <div>
                      <strong>
                        {customer(a.customer_id)?.full_name ||
                          "Walk-in customer"}
                      </strong>
                      <small>{customer(a.customer_id)?.phone}</small>
                    </div>
                  </div>
                </td>
                <td>
                  {itemsLabel(appointmentItems(a, data.services))}
                  <small>
                    {a.service_id ? "Treatment" : "Product sale"} /{" "}
                    {money(itemsTotal(appointmentItems(a, data.services)))}
                  </small>
                </td>
                <td className="muted">
                  {Math.round(
                    (new Date(`2000-01-01T${a.end_time}`).getTime() -
                      new Date(`2000-01-01T${a.start_time}`).getTime()) /
                      60000,
                  )}{" "}
                  min
                </td>
                <td>
                  <StatusBadge status={a.status} />
                </td>
                <td>
                  <button
                    aria-label="View appointment"
                    className="icon-button"
                    onClick={() => setDetail(a)}
                  >
                    <ArrowUpRight size={17} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    ) : (
      <EmptyState
        title="No appointments scheduled"
        action={() => newAppointment()}
      />
    );
  }
  if (path === "/login") return <Login />;
  if (!configured)
    return (
      <div className="setup">
        <Flower2 size={44} />
        <h1>Your center, beautifully organized.</h1>
        <p>Connect Supabase to open your secure workspace.</p>
        <p>
          Copy <code>.env.local.example</code> to <code>.env.local</code>, add
          your project URL and publishable key, run the database migration, and
          restart the app.
        </p>
      </div>
    );
  return (
    <div className="app-shell">
      <aside className={mobile ? "sidebar open" : "sidebar"}>
        <Link className="brand" href="/">
          <Image
            className="brand-logo"
            src="/vinu-logo.jpg"
            alt="Vinu Aesthetic Center logo"
            width={52}
            height={52}
            preload
          />
          <div>
            VINU<span>AESTHETIC CENTER</span>
          </div>
        </Link>
        <div className="sidebar-label">WORKSPACE</div>
        <nav>
          {nav
            .filter(
              ([label]) => label !== "Revenue" || canViewRevenue(user.role),
            )
            .map(([label, href, Icon]) => (
              <Link
                className={
                  activeNav?.[0] === label ? "nav-link active" : "nav-link"
                }
                key={href}
                href={href}
              >
                <Icon size={19} />
                {label}
                {label === "Appointments & Sales" && (
                  <span className="nav-count">{todays.length}</span>
                )}
              </Link>
            ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="care-note">
            <Flower2 size={24} />
            <p>
              A little care.
              <br />
              <strong>A beautiful difference.</strong>
            </p>
          </div>
          <div className="staff">
            <span className="avatar">{initials(user.name)}</span>
            <div>
              <strong>{user.name}</strong>
              <small>
                {user.role === "admin"
                  ? "Admin"
                  : user.role === "receptionist"
                    ? "Receptionist"
                    : "Staff"}
              </small>
            </div>
            <button
              className="icon-button"
              title="Log out"
              aria-label="Log out"
              onClick={async () => {
                {
                  const { error } = await getSupabase().auth.signOut();
                  if (error) {
                    notify(error.message);
                    return;
                  }
                }
                router.push("/login");
              }}
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>
      {mobile && (
        <div className="mobile-backdrop" onClick={() => setMobile(false)} />
      )}
      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumb">
            <button
              className="icon-button mobile-menu"
              aria-label="Open navigation"
              onClick={() => setMobile(!mobile)}
            >
              <Menu size={22} />
            </button>
            <span>Workspace</span>
            <ChevronRight size={13} />
            <strong>{activeNav?.[0] || "Customer profile"}</strong>
          </div>
          <div className="topbar-right">
            <ThemeToggle />
            <span className="today-label">
              <CalendarDays size={15} />
              {dateLabel(today())}
            </span>
            <span className="top-avatar">{initials(user.name)}</span>
          </div>
        </header>
        <main>
          {loading ? (
            <div className="loading">
              <div className="skeleton large" />
              <div className="stats">
                {[1, 2, 3, 4, 5].map((n) => (
                  <div className="skeleton" key={n} />
                ))}
              </div>
              <div className="skeleton schedule-skeleton" />
              <p>Preparing your workspace…</p>
            </div>
          ) : loadError ? (
            <EmptyError message={loadError} retry={reload} />
          ) : (
            <>
              <div className="page-heading">
                <div>
                  <span className="eyebrow">
                    {path === "/"
                      ? "A LITTLE ORGANIZATION. A LOT OF CARE."
                      : "YOUR CENTER, BEAUTIFULLY ORGANIZED"}
                  </span>
                  <h1>
                    {path === "/"
                      ? "A beautiful day starts here."
                      : selectedCustomer
                        ? selectedCustomer.full_name
                        : activeNav?.[0] || "Page not found"}
                  </h1>
                  <p>
                    {path === "/"
                      ? "Here’s what’s happening at your center today."
                      : path === "/appointments"
                        ? "Every visit, thoughtfully managed."
                        : path === "/calendar"
                          ? "A clear view of the days ahead."
                          : path.startsWith("/customers")
                            ? "Personal connections. Exceptional care."
                            : path === "/services"
                              ? "Curate the treatments your customers love."
                              : path === "/revenue"
                                ? "Your income, clearly organized."
                                : "The details that make your center yours."}
                  </p>
                </div>
                {path !== "/settings" &&
                  path !== "/revenue" &&
                  path !== "/products" && (
                    <button
                      className="primary"
                      onClick={() =>
                        path === "/customers"
                          ? setEditor({ table: "customers" })
                          : path === "/services"
                            ? setEditor({ table: "services" })
                            : newAppointment(selectedCustomer?.id)
                      }
                    >
                      <Plus size={17} />
                      {path === "/customers"
                        ? "Add Customer"
                        : path === "/services"
                          ? "Add Service"
                          : "New Appointment / Sale"}
                    </button>
                  )}
              </div>
              {path === "/products" && (
                <Products
                  products={data.products}
                  save={(values, id) => save("products", values, id)}
                />
              )}
              {path === "/revenue" && canViewRevenue(user.role) && (
                <Revenue data={data} />
              )}
              {path === "/" && (
                <>
                  <div className="stats">
                    {[
                      {
                        label: "Today’s appointments",
                        value: todays.length,
                        icon: CalendarDays,
                        note: "Your day at a glance",
                      },
                      {
                        label: "Upcoming",
                        value: upcoming.length,
                        icon: Clock,
                        note: "More moments of care",
                      },
                      {
                        label: "Completed today",
                        value: todays.filter((a) => a.status === "Completed")
                          .length,
                        icon: Check,
                        note: "Care, beautifully delivered",
                      },
                      {
                        label: "Cancelled today",
                        value: todays.filter((a) => a.status === "Cancelled")
                          .length,
                        icon: X,
                        note: "A little room in your day",
                      },
                      {
                        label: "Total customers",
                        value: data.customers.length,
                        icon: Users,
                        note: "Your growing community",
                      },
                    ].map(({ label, value, icon: Icon, note }, i) => (
                      <div className={`stat-card stat-${i}`} key={label}>
                        <div className="stat-label">
                          {label}
                          <Icon size={18} />
                        </div>
                        <div className="stat-value">
                          {String(value).padStart(2, "0")}
                        </div>
                        <small>{note}</small>
                      </div>
                    ))}
                  </div>
                  <div className="dashboard-columns">
                    <section className="panel schedule">
                      <div className="panel-heading">
                        <div>
                          <h2>
                            Today’s schedule{" "}
                            <span className="count">{todays.length}</span>
                          </h2>
                          <p>
                            {new Date(today() + "T12:00:00").toLocaleDateString(
                              "en-GB",
                              {
                                weekday: "long",
                                day: "numeric",
                                month: "long",
                              },
                            )}
                          </p>
                        </div>
                        <Link className="text-button" href="/calendar">
                          View calendar <ArrowUpRight size={15} />
                        </Link>
                      </div>
                      <div className="schedule-tabs">
                        <button
                          className={status === "" ? "selected" : ""}
                          onClick={() => setStatus("")}
                        >
                          All appointments <span>{todays.length}</span>
                        </button>
                        <button
                          className={status === "Confirmed" ? "selected" : ""}
                          onClick={() => setStatus("Confirmed")}
                        >
                          Confirmed
                        </button>
                        <button
                          className={status === "Completed" ? "selected" : ""}
                          onClick={() => setStatus("Completed")}
                        >
                          Completed
                        </button>
                      </div>
                      {appointmentTable(
                        todays.filter((a) => !status || a.status === status),
                      )}
                      <Link href="/appointments" className="panel-footer">
                        View all appointments <ArrowRight size={15} />
                      </Link>
                    </section>
                    <div className="dashboard-side">
                      <section className="welcome-card">
                        <span className="eyebrow">
                          THOUGHTFUL CARE, EVERY DAY
                        </span>
                        <h2>
                          Make room for
                          <br />a little radiance.
                        </h2>
                        <p>
                          A seamless day for you.
                          <br />
                          An exceptional visit for them.
                        </p>
                        <div className="botanical">
                          <Flower2 size={116} strokeWidth={0.65} />
                        </div>
                        <button onClick={() => newAppointment()}>
                          Book an appointment <ArrowUpRight size={16} />
                        </button>
                      </section>
                      <section className="panel next-card">
                        <span className="eyebrow">ON THE HORIZON</span>
                        <h2>Coming up next</h2>
                        {upcoming.slice(0, 2).map((a) => (
                          <button
                            className="upcoming"
                            key={a.id}
                            onClick={() => setDetail(a)}
                          >
                            <span className="mini-time">
                              {timeLabel(a.start_time).split(" ")[0]}
                              <small>{dateLabel(a.appointment_date)}</small>
                            </span>
                            <span>
                              <strong>
                                {customer(a.customer_id)?.full_name ||
                                  "Walk-in customer"}
                              </strong>
                              <small>
                                {itemsLabel(appointmentItems(a, data.services))}
                              </small>
                            </span>
                            <ChevronRight size={15} />
                          </button>
                        ))}
                        <Link href="/appointments" className="text-button">
                          See your schedule <ArrowRight size={14} />
                        </Link>
                      </section>
                      <div className="timezone">
                        <span className="live-dot" /> All times in Asia/Colombo
                      </div>
                    </div>
                  </div>
                </>
              )}
              {path === "/appointments" && (
                <section className="panel">
                  <div className="filters">
                    <SearchInput
                      value={search}
                      onChange={setSearch}
                      placeholder="Search customer or phone…"
                    />
                    <input
                      aria-label="Filter by date"
                      type="date"
                      value={dateFilter}
                      onChange={(e) => setDateFilter(e.target.value)}
                    />
                    <select
                      aria-label="Filter by status"
                      value={status}
                      onChange={(e) => setStatus(e.target.value)}
                    >
                      <option value="">All statuses</option>
                      {statuses.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                    <select
                      aria-label="Filter by visit type"
                      value={visitFilter}
                      onChange={(e) => setVisitFilter(e.target.value)}
                    >
                      <option value="">All visits</option>
                      <option value="treatment">Treatments</option>
                      <option value="sale">Product sales</option>
                    </select>
                    <select
                      aria-label="Filter by service"
                      value={serviceFilter}
                      onChange={(e) => setServiceFilter(e.target.value)}
                    >
                      <option value="">All services</option>
                      {data.services.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                    <button
                      className="icon-button"
                      title="Clear filters"
                      onClick={() => {
                        setSearch("");
                        setDateFilter("");
                        setStatus("");
                        setServiceFilter("");
                        setVisitFilter("");
                      }}
                    >
                      <SlidersHorizontal size={18} />
                    </button>
                  </div>
                  {appointmentTable(filtered, true)}
                  <div className="table-foot">
                    {filtered.length} appointments
                  </div>
                </section>
              )}
              {path === "/calendar" && (
                <section className="panel calendar-panel">
                  <div className="calendar-toolbar">
                    <div className="calendar-navigation">
                      <button
                        className="icon-button"
                        aria-label="Previous period"
                        onClick={() =>
                          setCalendarDate(
                            view === "Month"
                              ? shiftMonth(calendarDate, -1)
                              : shiftDate(
                                  calendarDate,
                                  view === "Week" ? -7 : -1,
                                ),
                          )
                        }
                      >
                        <ChevronLeft size={19} />
                      </button>
                      <button
                        className="icon-button"
                        aria-label="Next period"
                        onClick={() =>
                          setCalendarDate(
                            view === "Month"
                              ? shiftMonth(calendarDate, 1)
                              : shiftDate(
                                  calendarDate,
                                  view === "Week" ? 7 : 1,
                                ),
                          )
                        }
                      >
                        <ChevronRight size={19} />
                      </button>
                      <h2>{dateLabel(calendarDate)}</h2>
                      <button onClick={() => setCalendarDate(today())}>
                        Today
                      </button>
                    </div>
                    <div className="segmented">
                      {["Day", "Week", "Month"].map((s) => (
                        <button
                          key={s}
                          className={view === s ? "selected" : ""}
                          onClick={() => setView(s)}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                  <Calendar
                    date={calendarDate}
                    view={view}
                    appointments={appointments.filter((a) => !!a.service_id)}
                    customer={(id) => customer(id)?.full_name || ""}
                    service={(id) => service(id)?.name || ""}
                    onSelect={setDetail}
                  />
                  <div className="calendar-legend">
                    {(
                      [
                        "Pending",
                        "Confirmed",
                        "Completed",
                        "Cancelled",
                      ] as const
                    ).map((s) => (
                      <StatusBadge key={s} status={s} />
                    ))}
                  </div>
                </section>
              )}
              {path === "/customers" && (
                <section className="panel">
                  <div className="filters">
                    <SearchInput
                      value={search}
                      onChange={setSearch}
                      placeholder="Search customers by name or phone…"
                    />
                    <span className="muted">
                      {data.customers.length} customers in your care
                    </span>
                  </div>
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>Customer</th>
                          <th>Mobile number</th>
                          <th>Email</th>
                          <th>Member since</th>
                          <th />
                        </tr>
                      </thead>
                      <tbody>
                        {data.customers
                          .filter((c) =>
                            `${c.full_name} ${c.phone}`
                              .toLowerCase()
                              .includes(search.toLowerCase()),
                          )
                          .map((c) => (
                            <tr key={c.id}>
                              <td>
                                <Link
                                  className="person"
                                  href={`/customers/${c.id}`}
                                >
                                  <span className="avatar">
                                    {initials(c.full_name)}
                                  </span>
                                  <strong>{c.full_name}</strong>
                                </Link>
                              </td>
                              <td>{c.phone}</td>
                              <td>{c.email || "—"}</td>
                              <td>{dateLabel(c.created_at.slice(0, 10))}</td>
                              <td>
                                <Link
                                  className="text-button"
                                  href={`/customers/${c.id}`}
                                >
                                  View profile <ArrowUpRight size={15} />
                                </Link>
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                  {!data.customers.some((c) =>
                    `${c.full_name} ${c.phone}`
                      .toLowerCase()
                      .includes(search.toLowerCase()),
                  ) && <EmptyState title="No customers found" />}
                </section>
              )}
              {selectedCustomer && (
                <>
                  <Link className="back-link" href="/customers">
                    ← All customers
                  </Link>
                  <section className="panel profile">
                    <span className="avatar profile-avatar">
                      {initials(selectedCustomer.full_name)}
                    </span>
                    <div>
                      <h2>{selectedCustomer.full_name}</h2>
                      <p>
                        <Phone size={15} />
                        {selectedCustomer.phone}
                      </p>
                      <p>
                        <Mail size={15} />
                        {selectedCustomer.email || "No email added"}
                      </p>
                      <p>
                        <MapPin size={15} />
                        {selectedCustomer.address || "No address added"}
                      </p>
                      <p>
                        Date of birth:{" "}
                        {selectedCustomer.date_of_birth
                          ? dateLabel(selectedCustomer.date_of_birth)
                          : "—"}{" "}
                        · Gender: {selectedCustomer.gender || "—"}
                      </p>
                      <p className="muted">
                        {selectedCustomer.notes || "No customer notes yet."}
                      </p>
                    </div>
                    <div className="profile-actions">
                      <button
                        onClick={() =>
                          setEditor({
                            table: "customers",
                            record: selectedCustomer,
                          })
                        }
                      >
                        <Pencil size={15} />
                        Edit customer
                      </button>
                      <button
                        className="danger-outline"
                        onClick={() =>
                          askDelete("customers", selectedCustomer.id)
                        }
                      >
                        <Trash2 size={15} />
                        Delete
                      </button>
                    </div>
                  </section>
                  <section className="panel">
                    <div className="panel-heading">
                      <h2>Appointment history</h2>
                      <span className="muted">Past & upcoming visits</span>
                    </div>
                    {appointmentTable(
                      appointments.filter(
                        (a) => a.customer_id === selectedCustomer.id,
                      ),
                      true,
                    )}
                  </section>
                </>
              )}
              {path === "/services" && (
                <>
                  <div className="service-filters">
                    <SearchInput
                      value={search}
                      onChange={setSearch}
                      placeholder="Search services…"
                    />
                    <span className="muted">
                      {data.services.filter((s) => s.is_active).length} active
                      treatments
                    </span>
                  </div>
                  <div className="service-grid">
                    {data.services
                      .filter((s) =>
                        s.name.toLowerCase().includes(search.toLowerCase()),
                      )
                      .map((s, i) => (
                        <section className="panel service-card" key={s.id}>
                          <div className="service-top">
                            <span className={`service-icon tone-${i % 3}`}>
                              <Sparkles size={24} strokeWidth={1.3} />
                            </span>
                            <span
                              className={`badge ${s.is_active ? "completed" : "cancelled"}`}
                            >
                              <i />
                              {s.is_active ? "Active" : "Inactive"}
                            </span>
                          </div>
                          <h2>{s.name}</h2>
                          <p>
                            {s.description ||
                              "A personalized treatment, delivered with care."}
                          </p>
                          <div className="service-price">
                            <span>
                              <Clock size={15} />
                              {s.duration_minutes} min
                            </span>
                            <strong>{money(s.price)}</strong>
                          </div>
                          <div className="service-actions">
                            <button
                              onClick={() =>
                                setEditor({ table: "services", record: s })
                              }
                            >
                              Edit service
                            </button>
                            <button
                              className="text-button"
                              onClick={async () => {
                                try {
                                  await save(
                                    "services",
                                    { is_active: !s.is_active },
                                    s.id,
                                  );
                                  notify("Service availability updated.");
                                } catch (e) {
                                  notify((e as Error).message);
                                }
                              }}
                            >
                              {s.is_active ? "Deactivate" : "Activate"}
                            </button>
                            <button
                              className="icon-button"
                              aria-label={`Delete ${s.name}`}
                              onClick={() => askDelete("services", s.id)}
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </section>
                      ))}
                  </div>
                  {!data.services.length && (
                    <EmptyState title="No services yet" />
                  )}
                </>
              )}
              {path === "/settings" && (
                <section className="panel settings-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Business information</h2>
                      <p>The essentials for your aesthetic center.</p>
                    </div>
                    <Flower2 size={28} />
                  </div>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setBusy(true);
                      try {
                        await save(
                          "business_settings",
                          Object.fromEntries(new FormData(e.currentTarget)),
                          settings?.id,
                        );
                        notify("Business settings saved successfully.");
                      } catch (e) {
                        notify((e as Error).message);
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    <fieldset disabled={!isStaffRole(user.role) || busy}>
                      <Field label="Business name *">
                        <input
                          name="business_name"
                          required
                          defaultValue={settings?.business_name}
                        />
                      </Field>
                      <div className="form-grid">
                        <Field label="Business phone">
                          <input
                            name="phone"
                            type="tel"
                            defaultValue={settings?.phone}
                          />
                        </Field>
                        <Field label="Business email">
                          <input
                            name="email"
                            type="email"
                            defaultValue={settings?.email}
                          />
                        </Field>
                      </div>
                      <Field label="Business address">
                        <textarea
                          name="address"
                          defaultValue={settings?.address}
                        />
                      </Field>
                      <div className="setting-locale">
                        <span>
                          Timezone <strong>Asia/Colombo</strong>
                        </span>
                        <span>
                          Currency <strong>LKR · Sri Lankan Rupee</strong>
                        </span>
                      </div>
                      <div className="form-actions">
                        <button className="primary">
                          {busy ? "Saving…" : "Save settings"}
                        </button>
                      </div>
                    </fieldset>
                  </form>
                </section>
              )}
              {!activeNav && <EmptyState title="Page not found" />}
            </>
          )}
          <footer className="main-footer">
            <span>
              <Image
                className="footer-logo"
                src="/vinu-logo.jpg"
                alt="Vinu logo"
                width={28}
                height={28}
              />{" "}
              VINU <span className="muted">/</span> A considered space for
              exceptional care.
            </span>
            <span>Made for beautiful days.</span>
          </footer>
        </main>
      </div>
      {editor && (
        <Modal
          title={`${editor.record ? "Edit" : "New"} ${editor.table.slice(0, -1)}`}
          onClose={() => setEditor(null)}
        >
          {editor.table === "appointments" ? (
            <AppointmentForm
              initial={editor.record as Appointment | undefined}
              data={data}
              date={path === "/calendar" ? calendarDate : today()}
              customerId={editor.customerId}
              onClose={() => setEditor(null)}
              quickCustomer={async (v) => {
                try {
                  return await save("customers", v);
                } catch (e) {
                  notify((e as Error).message);
                  return "";
                }
              }}
              onSave={async (v) => {
                if (
                  v.status === "Cancelled" &&
                  editor.record &&
                  (editor.record as Appointment).status !== "Cancelled"
                ) {
                  setConfirmation({
                    title: "Cancel appointment?",
                    run: async () => {
                      await save("appointments", v, editor.record?.id);
                      setEditor(null);
                      notify("Appointment cancelled.");
                    },
                  });
                  return;
                }
                await save("appointments", v, editor.record?.id);
                setEditor(null);
                notify("Appointment saved successfully.");
              }}
            />
          ) : editor.table === "customers" ? (
            <CustomerForm
              initial={editor.record as Customer | undefined}
              onClose={() => setEditor(null)}
              onSave={async (v) => {
                await save("customers", v, editor.record?.id);
                setEditor(null);
                notify("Customer saved successfully.");
              }}
            />
          ) : (
            <ServiceForm
              initial={editor.record as Service | undefined}
              onClose={() => setEditor(null)}
              onSave={async (v) => {
                await save("services", v, editor.record?.id);
                setEditor(null);
                notify("Service saved successfully.");
              }}
            />
          )}
        </Modal>
      )}
      {detail && (
        <Modal title="Appointment details" onClose={() => setDetail(null)}>
          <div className="detail-title">
            <span className="avatar">
              {initials(customer(detail.customer_id)?.full_name || "")}
            </span>
            <div>
              <Link
                href={
                  detail.customer_id
                    ? `/customers/${detail.customer_id}`
                    : "/appointments"
                }
                onClick={() => setDetail(null)}
              >
                <h2>
                  {customer(detail.customer_id)?.full_name ||
                    "Walk-in customer"}
                </h2>
              </Link>
              <p>{customer(detail.customer_id)?.phone}</p>
            </div>
            <StatusBadge status={detail.status} />
          </div>
          <div className="detail-grid">
            <div>
              <small>Treatments / Products</small>
              <strong>
                {itemsLabel(appointmentItems(detail, data.services))}
              </strong>
            </div>
            <div>
              <small>Date</small>
              <strong>{dateLabel(detail.appointment_date)}</strong>
            </div>
            <div>
              <small>Time</small>
              <strong>
                {timeLabel(detail.start_time)} – {timeLabel(detail.end_time)}
              </strong>
            </div>
            <div>
              <small>Notes</small>
              <strong>{detail.notes || "No notes added"}</strong>
            </div>
          </div>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Quantity</th>
                  <th>Unit price</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {appointmentItems(detail, data.services).map((item, i) => (
                  <tr key={i}>
                    <td>
                      {item.name}
                      <small>{item.kind}</small>
                    </td>
                    <td>{item.quantity}</td>
                    <td>{money(item.unit_price)}</td>
                    <td>{money(itemsTotal([item]))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            <strong>
              Total:{" "}
              {money(itemsTotal(appointmentItems(detail, data.services)))}
            </strong>
          </p>
          <p className="muted tiny">
            Created{" "}
            {new Date(detail.created_at).toLocaleString("en-GB", {
              timeZone: "Asia/Colombo",
            })}
            <br />
            Updated{" "}
            {new Date(detail.updated_at).toLocaleString("en-GB", {
              timeZone: "Asia/Colombo",
            })}
          </p>
          <div className="form-actions wrap">
            <button
              className="danger-outline"
              onClick={() => askDelete("appointments", detail.id)}
            >
              Delete
            </button>
            <button
              disabled={detail.status === "Cancelled"}
              onClick={() =>
                setConfirmation({
                  title: "Cancel appointment?",
                  run: async () => {
                    await save(
                      "appointments",
                      { ...detail, status: "Cancelled" },
                      detail.id,
                    );
                    setDetail(null);
                    notify("Appointment cancelled.");
                  },
                })
              }
            >
              Cancel appointment
            </button>
            <button
              className="primary"
              onClick={() => {
                setEditor({ table: "appointments", record: detail });
                setDetail(null);
              }}
            >
              Edit / reschedule
            </button>
          </div>
        </Modal>
      )}
      {confirmation && (
        <ConfirmDialog
          title={confirmation.title}
          busy={busy}
          onClose={() => {
            if (!busy) setConfirmation(null);
          }}
          onConfirm={async () => {
            setBusy(true);
            try {
              await confirmation.run();
              setConfirmation(null);
            } catch (e) {
              notify((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        />
      )}
      {toast && (
        <div className="toast" role="status">
          <span>{toast}</span>
          <button
            className="icon-button"
            aria-label="Dismiss notification"
            onClick={() => setToast("")}
          >
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
function EmptyError({
  message,
  retry,
}: {
  message: string;
  retry: () => void;
}) {
  return (
    <div className="empty">
      <h2>We couldn’t load your workspace</h2>
      <p role="alert">{message}</p>
      <button onClick={retry}>Try again</button>
      <Link href="/login">Return to login</Link>
    </div>
  );
}
function Calendar({
  date,
  view,
  appointments,
  customer,
  service,
  onSelect,
}: {
  date: string;
  view: string;
  appointments: Appointment[];
  customer: (id: string | null) => string;
  service: (id: string | null) => string;
  onSelect: (a: Appointment) => void;
}) {
  const weekday = (new Date(date + "T12:00:00Z").getUTCDay() + 6) % 7;
  let start = view === "Week" ? shiftDate(date, -weekday) : date;
  if (view === "Month") {
    const first = date.slice(0, 7) + "-01";
    start = shiftDate(
      first,
      -((new Date(first + "T12:00:00Z").getUTCDay() + 6) % 7),
    );
  }
  const days = Array.from(
    { length: view === "Month" ? 42 : view === "Week" ? 7 : 1 },
    (_, i) => shiftDate(start, i),
  );
  return (
    <div className={`calendar-grid ${view.toLowerCase()}`}>
      {days.map((d) => (
        <div
          key={d}
          className={`calendar-day ${d === today() ? "is-today" : ""} ${d.slice(0, 7) !== date.slice(0, 7) ? "other-month" : ""}`}
        >
          <div className="day-label">
            <span>
              {new Date(d + "T12:00:00Z").toLocaleDateString("en-GB", {
                weekday: "short",
                timeZone: "UTC",
              })}
            </span>
            <strong>{Number(d.slice(-2))}</strong>
          </div>
          <div className="day-events">
            {appointments
              .filter((a) => a.appointment_date === d)
              .map((a) => (
                <button
                  className={`calendar-event event-${a.status.toLowerCase().replaceAll(" ", "-")}`}
                  key={a.id}
                  onClick={() => onSelect(a)}
                >
                  <small>{timeLabel(a.start_time)}</small>
                  <strong>{customer(a.customer_id)}</strong>
                  <span>
                    {a.items?.length
                      ? itemsLabel(a.items)
                      : service(a.service_id)}
                  </span>
                  <small>{a.status}</small>
                </button>
              ))}
          </div>
        </div>
      ))}
    </div>
  );
}
function Login() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div className="login-page">
      <div className="login-art">
        <div className="brand">
          <Image
            className="brand-logo"
            src="/vinu-logo.jpg"
            alt="Vinu Aesthetic Center logo"
            width={72}
            height={72}
            preload
          />
          <div>
            VINU<span>AESTHETIC CENTER</span>
          </div>
        </div>
        <div>
          <span className="eyebrow">THE ART OF THOUGHTFUL CARE</span>
          <h1>
            Beautiful care.
            <br />
            Effortlessly
            <br />
            organized.
          </h1>
          <p>
            A little more ease in your day.
            <br />A little more time for what matters.
          </p>
        </div>
        <Flower2 className="login-flower" size={260} strokeWidth={0.5} />
        <small>A considered space for exceptional care.</small>
      </div>
      <div className="login-form">
        <ThemeToggle />
        <Image
          className="brand-logo login-mobile-logo"
          src="/vinu-logo.jpg"
          alt="Vinu Aesthetic Center logo"
          width={80}
          height={80}
        />
        <span className="eyebrow">WELCOME TO YOUR WORKSPACE</span>
        <h1>Welcome back.</h1>
        <p className="muted">Sign in to take care of the day ahead.</p>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError("");
            const v = new FormData(e.currentTarget);
            try {
              const { error } = await getSupabase().auth.signInWithPassword({
                email: String(v.get("email")),
                password: String(v.get("password")),
              });
              if (error) throw error;
              const { data: authData, error: authError } =
                await getSupabase().auth.getUser();
              if (authError || !authData.user)
                throw new Error(
                  "Unable to verify your account. Please sign in again.",
                );
              const { data: profile, error: profileError } = await getSupabase()
                .from("profiles")
                .select("role")
                .eq("id", authData.user.id)
                .single();
              if (profileError || !isStaffRole(profile?.role)) {
                await getSupabase().auth.signOut();
                throw new Error(
                  "Your account needs an Admin or Receptionist profile. Contact your administrator.",
                );
              }
              window.location.assign("/");
            } catch (e) {
              setError((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <Field label="Email address">
            <input
              name="email"
              type="email"
              required
              autoComplete="username"
              placeholder="you@yourcenter.lk"
            />
          </Field>
          <Field label="Password">
            <PasswordInput
              name="password"
              required
              autoComplete="current-password"
              placeholder="Enter your password"
            />
          </Field>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button
            className="primary login-submit"
            disabled={busy || !configured}
          >
            {busy ? "Signing in…" : "Sign in"}
            <ArrowRight size={17} />
          </button>
        </form>
        {!configured && (
          <p className="error" role="status">
            Supabase is not connected yet. Add the project URL and publishable
            key to .env.local, then restart the app to sign in.
          </p>
        )}
        <p className="tiny muted">
          Staff access only. Contact your administrator for account assistance.
        </p>
      </div>
    </div>
  );
}
