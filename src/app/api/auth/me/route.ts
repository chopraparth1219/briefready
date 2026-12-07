import { NextResponse } from "next/server";
import { z } from "zod";
import { findUserById, updateFreelancerSpecialty } from "@/lib/store";
import { getServerSession, sanitizeUser } from "@/lib/server-auth";

export async function GET() {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ user: null }, { status: 200 });
  }

  const stored = await findUserById(session.userId);
  if (!stored) {
    return NextResponse.json({ user: null }, { status: 200 });
  }

  return NextResponse.json({ user: sanitizeUser(stored) }, { status: 200 });
}

const UpdateSpecialtySchema = z.object({
  specialty: z.string().trim().min(2, "Specialty must be at least 2 characters."),
});

export async function PATCH(request: Request) {
  const session = await getServerSession();
  if (!session || session.role !== "freelancer") {
    return NextResponse.json(
      { error: "Freelancer authentication required." },
      { status: 401 }
    );
  }

  const body = await request.json();
  const parsed = UpdateSpecialtySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid specialty." },
      { status: 400 }
    );
  }

  const updated = await updateFreelancerSpecialty(
    session.userId,
    parsed.data.specialty
  );
  if (!updated) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  return NextResponse.json({ user: updated }, { status: 200 });
}
