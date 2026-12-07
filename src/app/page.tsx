import { Navbar } from "@/components/Navbar";
import { CinematicHero } from "@/components/CinematicHero";

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#1a1512] text-[#f8f5f2]">
      <Navbar />
      <main className="flex-1">
        <CinematicHero />
      </main>
      <footer className="border-t border-white/10 bg-[#120e0c] py-8 text-center text-xs tracking-widest text-[#f8f5f2]/45 uppercase">
        BriefReady Studio • Deterministic Anti-Hallucination Intake
      </footer>
    </div>
  );
}
