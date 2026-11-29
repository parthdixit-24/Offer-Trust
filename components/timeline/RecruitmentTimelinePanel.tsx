"use client";

import React, { useEffect, useState } from "react";
import { Calendar, Plus, Download, Trash2 } from "lucide-react";
import { useToast } from "@/components/shared/ToastProvider";
import { formatDate } from "@/lib/utils";

interface TimelineEventItem {
  id: string;
  title: string;
  eventType: string;
  eventDate: string;
  companyName: string | null;
  notes: string | null;
}

export function RecruitmentTimelinePanel() {
  const { pushToast } = useToast();
  const [events, setEvents] = useState<TimelineEventItem[]>([]);
  const [title, setTitle] = useState("");
  const [eventType, setEventType] = useState("OFFER_DEADLINE");
  const [eventDate, setEventDate] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/timeline");
      if (res.ok) {
        const d = await res.json();
        setEvents(d.events || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const id = requestAnimationFrame(() => void load());
    return () => cancelAnimationFrame(id);
  }, []);

  const addEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/timeline", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, eventType, eventDate, companyName }),
    });
    if (res.ok) {
      pushToast({ type: "success", title: "Timeline event added" });
      setTitle("");
      setEventDate("");
      setCompanyName("");
      void load();
    }
  };

  const removeEvent = async (id: string) => {
    await fetch(`/api/timeline?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    void load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Calendar className="h-6 w-6 text-[#2563EB]" />
          Recruitment Timeline &amp; Deadlines (IST)
        </h1>
        <p className="text-xs text-[var(--text-secondary)]">
          Track offer acceptance deadlines, joining dates, and export standard .ics calendar reminders without granting Google Calendar access.
        </p>
      </div>

      <form onSubmit={addEvent} className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 shadow-sm grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
        <input type="text" required placeholder="Event Title (e.g. Offer Acceptance)" value={title} onChange={(e) => setTitle(e.target.value)} className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2" />
        <select value={eventType} onChange={(e) => setEventType(e.target.value)} className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2">
          <option value="OFFER_DEADLINE">Offer Deadline</option>
          <option value="JOINING_DATE">Joining Date</option>
          <option value="VERIFICATION">Verification Follow-up</option>
          <option value="REMINDER">Reminder</option>
        </select>
        <input type="date" required value={eventDate} onChange={(e) => setEventDate(e.target.value)} className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2" />
        <button type="submit" className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#2563EB] px-4 py-2 font-semibold text-white">
          <Plus className="h-4 w-4" /> Add Event
        </button>
      </form>

      {loading ? (
        <div className="h-32 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
      ) : events.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-color)] p-10 text-center text-xs text-[var(--text-secondary)]">
          No upcoming recruitment deadlines logged yet.
        </div>
      ) : (
        <div className="space-y-3">
          {events.map((ev) => (
            <div key={ev.id} className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div>
                <span className="rounded bg-blue-50 text-[#2563EB] px-2 py-0.5 font-semibold text-[10px]">
                  {ev.eventType.replace(/_/g, " ")}
                </span>
                <p className="text-sm font-bold mt-1">{ev.title}</p>
                <p className="text-[var(--text-secondary)]">
                  Date: {formatDate(ev.eventDate)} {ev.companyName ? `• ${ev.companyName}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={`/api/timeline?ics=${ev.id}`}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-color)] px-3 py-1.5 font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Download className="h-3.5 w-3.5" /> .ICS
                </a>
                <button type="button" onClick={() => removeEvent(ev.id)} className="rounded-lg border border-red-200 p-1.5 text-[#DC2626]">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
