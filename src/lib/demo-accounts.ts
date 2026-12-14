import type { UserRole } from "@/lib/types";

export const DEMO_ACCOUNTS = {
  client: {
    role: "client",
    email: "demo.client@gmail.com",
    password: "BriefReadyDemo-Client-2026",
    name: "BriefReady Demo Client",
    specialty: null,
  },
  freelancer: {
    role: "freelancer",
    email: "demo.freelancer@gmail.com",
    password: "BriefReadyDemo-Freelancer-2026",
    name: "BriefReady Demo Freelancer",
    specialty: "Web & Product Development",
  },
} as const satisfies Record<string, {
  role: UserRole;
  email: string;
  password: string;
  name: string;
  specialty: string | null;
}>;
