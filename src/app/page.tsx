import { Navbar } from "@/components/Navbar";
import { CinematicHero } from "@/components/CinematicHero";

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#08090c] text-[#f2f4f7]">
      <Navbar />
      <main className="flex-1">
        <CinematicHero />
      </main>
      <footer className="border-t border-white/10 bg-[#0b0d10] py-8 text-center text-xs tracking-widest text-[#f2f4f7]/45 uppercase">
        BriefReady Studio • Clear briefs for better projects
      </footer>
    </div>
  );
}
