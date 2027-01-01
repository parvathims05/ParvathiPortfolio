
import { useState } from "react";
import {
  ArrowRight,
  FileText,
} from "lucide-react";

import World from "./components/World";
import IntroRobot from "./components/IntroRobot";
import "./App.css";

export default function App() {
  const [entered, setEntered] = useState(false);

  if (entered) {
    return <World onExit={() => setEntered(false)} />;
  }

  return (
    <main className="entrance">

      <IntroRobot />

      <nav className="topbar">
        <div className="logo">
          P<span>.</span>
        </div>
      </nav>

      <section className="hero">

        <div className="hero-copy">

          <p className="eyebrow">
            <span className="status-dot"></span>
            WELCOME TO MY LITTLE UNIVERSE
          </p>

          <h1>
            Hello, I'm
            <br />
            <span>Parvathi.</span>
          </h1>

          <p className="intro">
            MCA student, creative thinker and technology enthusiast.
            I love exploring ideas, building things and discovering
            what technology can make possible.
          </p>

          <div className="entrance-actions">

            <button
              className="enter-button"
              onClick={() => setEntered(true)}
            >
              ENTER MY WORLD
              <ArrowRight size={18} />
            </button>

            <a
              className="resume-entry-button"
              href="/documents/resume.pdf"
              target="_blank"
              rel="noopener noreferrer"
            >
              <FileText size={17} />
              VIEW MY RESUME
              <ArrowRight size={16} />
            </a>

          </div>

          <p className="hint">
            ✦ EXPLORE · DISCOVER · CREATE
          </p>

        </div>

        <div className="portrait-area">

          <div className="portrait-orbit orbit-one"></div>
          <div className="portrait-orbit orbit-two"></div>
          <div className="portrait-glow"></div>

          <div className="floating-tag tag-top">
            ✦ Curiosity first
          </div>

          <img
           src={`${import.meta.env.BASE_URL}images/parvathi.webp`}
            alt="Parvathi"
            className="portrait"
          />

          <div className="floating-note">

            <span className="note-label">
              CURRENTLY EXPLORING
            </span>

            <strong>
              Technology
              <br />
              & creativity.
            </strong>

          </div>

          <div className="floating-tag tag-bottom">
            Ideas into reality
          </div>

        </div>

      </section>

      <footer className="bottom-bar">
        <span>EXPLORE · DISCOVER · CREATE</span>
      </footer>

    </main>
  );
}
