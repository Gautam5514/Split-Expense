import {
  ArrowLeft, ArrowRight, ArrowUpRight, Bell, CalendarDays, CircleUserRound, House,
  Landmark, MessageCircle, Plane, Plus, Split, Users, Wallet,
} from "lucide-react";
import s from "./DownloadApp.module.css";

/* The two app screens in the download page hero, drawn in HTML so they stay
   sharp at any size. They follow the real Android app (home + group screen);
   names and amounts are samples, and the sums add up. Sizes are in em, so the
   phone scales with its font-size. Decorative: hidden from screen readers. */

const STATS = [
  { label: "Your groups", value: "4", sub: "Currently splitting", icon: Users, tint: "#e3f0ff", ink: "#2563a8" },
  { label: "This month", value: "₹8,420", sub: "Mostly food", icon: CalendarDays, tint: "#dcf7ea", ink: "#0f8a5f" },
  { label: "You owe", value: "₹640", sub: "Time to settle up", icon: ArrowUpRight, tint: "#ffe3e6", ink: "#d92d45", color: "#d92d45" },
  { label: "You're owed", value: "₹5,250", sub: "From 2 people", icon: Landmark, tint: "#dcf7ea", ink: "#0f8a5f", color: "#0f8a5f" },
];

const GROUPS = [
  { name: "Goa Trip", letter: "G", bg: "#5259bc", faces: ["#f2b8a0", "#a0c4f2", "#b9a0f2"] },
  { name: "Flat 302", letter: "F", bg: "#0f8a7a", faces: ["#f2d4a0", "#a0f2cf"] },
];

// Total 24,600 between 4 people: 6,150 each.
const MEMBERS = [
  { name: "Priya", bg: "#f2b8a0", paid: "₹11,400", net: "+₹5,250", up: true },
  { name: "Rahul", bg: "#a0c4f2", paid: "₹7,800", net: "+₹1,650", up: true },
  { name: "Meera", bg: "#b9a0f2", paid: "₹5,400", net: "-₹750", up: false },
  { name: "Kabir", bg: "#a0f2cf", paid: "₹0", net: "-₹6,150", up: false },
];

function Frame({ className, children }) {
  return (
    <div className={`${s.phone} ${className}`}>
      <div className={s.screen}>
        <div className={s.status}><span>9:41</span><i /><span>5G</span></div>
        {children}
      </div>
    </div>
  );
}

export function HomePhone({ className = "" }) {
  return (
    <Frame className={className}>
      <div className={s.row}>
        <b className={s.face} style={{ background: "#f2b8a0" }}>P</b>
        <span className={s.grow}><small>Good evening,</small><strong>Priya</strong></span>
        <Bell />
      </div>
      <div className={s.pair}>
        <span className={s.pill}><Split /> Quick Split</span>
        <span className={`${s.pill} ${s.ink}`}><Plus /> New group</span>
      </div>
      <div className={s.stats}>
        {STATS.map(({ label, value, sub, icon: Icon, tint, ink, color }) => (
          <div key={label} className={s.tile}>
            <em style={{ background: tint, color: ink }}><Icon /></em>
            <small>{label}</small>
            <strong style={{ color }}>{value}</strong>
            <small>{sub}</small>
          </div>
        ))}
      </div>
      <p className={s.label}>Active trips and groups</p>
      {GROUPS.map((g) => (
        <div key={g.name} className={`${s.tile} ${s.row}`}>
          <b className={s.face} style={{ background: g.bg, color: "#fff" }}>{g.letter}</b>
          <span className={s.grow}>
            <strong>{g.name}</strong>
            <span className={s.faces}>{g.faces.map((c) => <i key={c} style={{ background: c }} />)}</span>
          </span>
          <span className={s.go}><ArrowRight /></span>
        </div>
      ))}
      <p className={s.label}>Recent</p>
      <div className={`${s.tile} ${s.row}`}>
        <span className={s.grow}><strong>Scooter rental</strong><small>Goa Trip · paid by Rahul</small></span>
        <strong>₹1,200</strong>
      </div>
      <div className={s.nav}>
        <span className={s.go}><House /></span><MessageCircle /><Wallet /><CircleUserRound />
        <span className={s.go}><Plus /></span>
      </div>
    </Frame>
  );
}

export function GroupPhone({ className = "" }) {
  return (
    <Frame className={className}>
      <div className={s.row}>
        <span className={s.back}><ArrowLeft /></span>
        <span className={s.grow}><strong className={s.big}>Goa Trip</strong><small>Trip · 4 members</small></span>
        <Plane />
      </div>
      <div className={`${s.tile} ${s.totals}`}>
        <span><small>Group total</small><strong className={s.big}>₹24,600</strong></span>
        <span><small>Your share</small><strong className={s.big}>₹6,150</strong></span>
      </div>
      <div className={s.pair}>
        <span className={s.pill}><Users /> Members (4)</span>
        <span className={`${s.pill} ${s.ink}`}><Plus /> Add expense</span>
      </div>
      <p className={s.label}>Who paid</p>
      <div className={s.tile}>
        {MEMBERS.slice(0, 3).map((m) => (
          <div key={m.name} className={s.line}>
            <b className={s.face} style={{ background: m.bg }}>{m.name[0]}</b>
            <span className={s.grow}>{m.name}</span><strong>{m.paid}</strong>
          </div>
        ))}
      </div>
      <p className={s.label}>Balances</p>
      <div className={s.tile}>
        {MEMBERS.map((m) => (
          <div key={m.name} className={s.line}>
            <span className={s.grow}>{m.name}</span>
            <strong style={{ color: m.up ? "#0f8a5f" : "#d92d45" }}>{m.net}</strong>
          </div>
        ))}
      </div>
    </Frame>
  );
}
