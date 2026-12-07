import { NextResponse } from "next/server";
import { getAvailableSpecialties } from "@/lib/store";

export async function GET() {
  try {
    const specialties = await getAvailableSpecialties();
    return NextResponse.json({ specialties });
  } catch (error) {
    console.error("[GET /api/specialties] Error:", error);
    return NextResponse.json(
      { error: "Failed to load available freelancer specialties." },
      { status: 500 }
    );
  }
}
