import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET(req: NextRequest) {
  const auth = await requireRole(["CANDIDATE", "HR"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const icsId = req.nextUrl.searchParams.get("ics");
  if (icsId) {
    const ev = await prisma.recruitmentTimelineEvent.findFirst({
      where: { id: icsId, userId: auth.user.id },
    });
    if (!ev) {
      return NextResponse.json({ error: "Event not found." }, { status: 404 });
    }
    const dt = ev.eventDate.toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//OfferTrust//Recruitment Timeline//EN",
      "BEGIN:VEVENT",
      `UID:${ev.id}@offertrust.local`,
      `DTSTAMP:${dt}`,
      `DTSTART:${dt}`,
      `SUMMARY:${ev.title}`,
      `DESCRIPTION:${ev.notes || ev.companyName || "OfferTrust Deadline"}`,
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");

    return new NextResponse(ics, {
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": `attachment; filename="offertrust-event-${ev.id}.ics"`,
      },
    });
  }

  const [events, offers] = await Promise.all([
    prisma.recruitmentTimelineEvent.findMany({
      where: { userId: auth.user.id },
      orderBy: { eventDate: "asc" },
    }),
    prisma.offer.findMany({
      where: {
        OR: [{ candidateId: auth.user.id }, { issuedByUserId: auth.user.id }],
      },
      include: {
        versions: { orderBy: { versionNumber: "desc" }, take: 1 },
      },
    }),
  ]);

  return NextResponse.json({ events, offers });
}

export async function POST(req: NextRequest) {
  const auth = await requireRole(["CANDIDATE", "HR"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await req.json();
  const title = String(body.title || "").trim();
  const eventType = String(body.eventType || "REMINDER");
  const eventDate = new Date(String(body.eventDate || ""));
  if (!title || Number.isNaN(eventDate.getTime())) {
    return NextResponse.json(
      { error: "Title and valid event date are required." },
      { status: 400 }
    );
  }

  const created = await prisma.recruitmentTimelineEvent.create({
    data: {
      userId: auth.user.id,
      title,
      eventType,
      eventDate,
      companyName: body.companyName ? String(body.companyName).trim() : null,
      notes: body.notes ? String(body.notes).trim() : null,
    },
  });

  return NextResponse.json({ event: created }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireRole(["CANDIDATE", "HR"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const id = req.nextUrl.searchParams.get("id") || "";
  await prisma.recruitmentTimelineEvent.deleteMany({
    where: { id, userId: auth.user.id },
  });
  return NextResponse.json({ ok: true });
}
