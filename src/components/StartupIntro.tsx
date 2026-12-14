"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";

export function StartupIntro() {
  const [visible, setVisible] = useState(true);

  if (!visible) return null;

  return (
    <div
      className="briefready-intro"
      aria-hidden="true"
      onAnimationEnd={() => setVisible(false)}
    >
      <div className="briefready-intro-content">
        <span className="briefready-intro-mark">
          <Sparkles aria-hidden="true" />
        </span>
        <p className="briefready-intro-title">BRIEFREADY</p>
        <p className="briefready-intro-caption">Clear briefs. Better starts.</p>
        <span className="briefready-intro-progress" />
      </div>
    </div>
  );
}
