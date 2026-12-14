import { NextResponse } from "next/server";
import { getAvailableSpecialties } from "@/lib/store";
import { getServerSession } from "@/lib/server-auth";

export async function GET() {
  try {
    const specialties = await getAvailableSpecialties();
    const session = await getServerSession();
    // Only signed-in clients need the freelancer directory and contact details.
    const visibleSpecialties = session?.role === "client"
      ? specialties
      : specialties.map((specialty) => ({
          ...specialty,
          freelancers: [],
        }));
    return NextResponse.json({ specialties: visibleSpecialties });
  } catch (error) {
    console.error("[GET /api/specialties] Error:", error);
    return NextResponse.json(
      { error: "Failed to load available freelancer specialties." },
      { status: 500 }
    );
  }
}
