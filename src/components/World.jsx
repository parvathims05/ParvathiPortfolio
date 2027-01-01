
import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  Canvas,
  useFrame,
  useLoader,
  useThree,
} from "@react-three/fiber";

import { Html, useAnimations } from "@react-three/drei";

import {
  Box3,
  Vector3,
  LoopRepeat,
} from "three";

import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { KTX2Loader } from "three/addons/loaders/KTX2Loader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { MeshoptDecoder } from "meshoptimizer";

import "./HouseWorld.css";

// ========================================
// MODEL PATHS
// ========================================

const ROOM_MODEL = "/models/living-room.glb";
const WORKSTATION_MODEL = "/models/tech-workstation.glb";
const ROBOT_MODEL = "/models/robot-animated.glb";
const CORRIDOR_MODEL = "/models/multi-door-room.glb";

// ========================================
// MODEL LOADER
// ========================================

function useModel(url) {
  const gl = useThree((state) => state.gl);

  const extendLoader = useCallback(
    (loader) => {
      loader.setMeshoptDecoder(MeshoptDecoder);

      const ktx2 = new KTX2Loader();
      ktx2.setTranscoderPath("/basis/");
      ktx2.detectSupport(gl);

      loader.setKTX2Loader(ktx2);
    },
    [gl]
  );

  return useLoader(GLTFLoader, url, extendLoader);
}

function prepareModel(scene) {
  const model = clone(scene);

  model.traverse((object) => {
    if (object.isMesh) {
      object.castShadow = true;
      object.receiveShadow = true;
    }
  });

  return model;
}

// ========================================
// LIVING ROOM
// ========================================

function LivingRoom({ onReady }) {
  const { scene } = useModel(ROOM_MODEL);

  const room = useMemo(() => {
    const model = prepareModel(scene);
    const sofaObjects = [];

    model.traverse((object) => {
      if (object.name && /sofa|couch/i.test(object.name)) {
        sofaObjects.push(object);
      }
    });

    sofaObjects.forEach((object) => object.removeFromParent());

    const bounds = new Box3().setFromObject(model);
    const center = bounds.getCenter(new Vector3());

    model.position.x -= center.x;
    model.position.z -= center.z;
    model.position.y -= bounds.min.y;

    return model;
  }, [scene]);

  useEffect(() => {
    const bounds = new Box3().setFromObject(room);
    onReady(bounds.getSize(new Vector3()));
  }, [room, onReady]);

  return <primitive object={room} scale={0.78} />;
}

// ========================================
// TECH WORKSTATION
// ========================================

function Workstation({ roomSize }) {
  const { scene } = useModel(WORKSTATION_MODEL);

  const workstation = useMemo(() => {
    const model = prepareModel(scene);
    const bounds = new Box3().setFromObject(model);
    const center = bounds.getCenter(new Vector3());
    const dimensions = bounds.getSize(new Vector3());

    model.position.x -= center.x;
    model.position.z -= center.z;
    model.position.y -= bounds.min.y;

    return {
      model,
      width: Math.max(dimensions.x, 0.01),
    };
  }, [scene]);

  const targetWidth = roomSize
    ? roomSize.x * 0.78 * 0.43
    : 2.5;

  const scale = Math.min(targetWidth / workstation.width, 2.5);

  return (
    <group
      position={[
        0,
        0,
        roomSize ? roomSize.z * 0.78 * 0.12 : 0,
      ]}
    >
      <primitive object={workstation.model} scale={scale} />
    </group>
  );
}

// ========================================
// WALKING ROBOT
// ========================================

function WalkingRobot({ roomSize }) {
  const movementRef = useRef();
  const animationRootRef = useRef();

  const { scene, animations } = useModel(ROBOT_MODEL);

  const robot = useMemo(() => clone(scene), [scene]);

  const { actions, names } = useAnimations(
    animations,
    animationRootRef
  );

  useEffect(() => {
    if (!names.length) return;

    const walkName = names.find((name) =>
      /walk|walking|run/i.test(name)
    );

    const idleName = names.find((name) =>
      /idle/i.test(name)
    );

    const action = actions[walkName || idleName || names[0]];

    if (action) {
      action.reset();
      action.setLoop(LoopRepeat, Infinity);
      action.fadeIn(0.3);
      action.play();
    }

    return () => action?.fadeOut(0.2);
  }, [actions, names]);

  const route = useMemo(() => {
    const roomWidth = roomSize ? roomSize.x * 0.78 : 8;
    const roomDepth = roomSize ? roomSize.z * 0.78 : 5;

    const sideX = roomWidth * 0.36;
    const sideZ = roomDepth * 0.34;

    return [
      [-sideX, 0, sideZ],
      [sideX, 0, sideZ],
      [sideX, 0, -sideZ],
      [-sideX, 0, -sideZ],
    ];
  }, [roomSize]);

  const waypoint = useRef(0);

  useEffect(() => {
    waypoint.current = 0;
  }, [route]);

  useFrame((_, delta) => {
    const group = movementRef.current;
    if (!group) return;

    const target = route[waypoint.current];

    const dx = target[0] - group.position.x;
    const dz = target[2] - group.position.z;
    const distance = Math.sqrt(dx * dx + dz * dz);

    if (distance < 0.12) {
      waypoint.current = (waypoint.current + 1) % route.length;
      return;
    }

    const step = Math.min(0.65 * delta, distance);

    group.position.x += (dx / distance) * step;
    group.position.z += (dz / distance) * step;

    const targetAngle = Math.atan2(dx, dz);
    let difference = targetAngle - group.rotation.y;

    while (difference > Math.PI) difference -= Math.PI * 2;
    while (difference < -Math.PI) difference += Math.PI * 2;

    group.rotation.y += difference * Math.min(delta * 5, 1);
  });

  return (
    <group ref={movementRef} position={route[0]}>
      <group ref={animationRootRef}>
        <primitive object={robot} scale={0.55} />
      </group>
    </group>
  );
}

// ========================================
// LIVING ROOM CAMERA
// ========================================

function RoomCamera({ contentRef }) {
  const { camera, size } = useThree();
  const fitted = useRef(false);

  useEffect(() => {
    fitted.current = false;
  }, [size.width, size.height]);

  useFrame(() => {
    if (fitted.current || !contentRef.current) return;

    contentRef.current.updateWorldMatrix(true, true);

    const bounds = new Box3().setFromObject(contentRef.current);
    if (bounds.isEmpty()) return;

    const center = bounds.getCenter(new Vector3());
    const dimensions = bounds.getSize(new Vector3());

    const verticalFov = camera.fov * Math.PI / 180;

    const horizontalFov = 2 * Math.atan(
      Math.tan(verticalFov / 2) * size.width / size.height
    );

    const verticalDistance =
      dimensions.y / (2 * Math.tan(verticalFov / 2));

    const horizontalDistance =
      dimensions.x / (2 * Math.tan(horizontalFov / 2));

    const distance = Math.max(
      verticalDistance,
      horizontalDistance,
      dimensions.z * 0.65
    ) * 1.08;

    camera.position.copy(
      center.clone().add(
        new Vector3(0, 0.2, 1).normalize().multiplyScalar(distance)
      )
    );

    camera.lookAt(
      center.x,
      center.y + dimensions.y * 0.08,
      center.z
    );

    camera.near = 0.1;
    camera.far = distance * 10;
    camera.updateProjectionMatrix();

    fitted.current = true;
  });

  return null;
}

// ========================================
// LIVING ROOM CONTENTS
// ========================================

function RoomContents() {
  const contentRef = useRef();
  const [roomSize, setRoomSize] = useState(null);

  const handleReady = useCallback((dimensions) => {
    setRoomSize(dimensions);
  }, []);

  return (
    <>
      <group ref={contentRef}>
        <LivingRoom onReady={handleReady} />

        {roomSize && (
          <Workstation roomSize={roomSize} />
        )}
      </group>

      {roomSize && (
        <WalkingRobot roomSize={roomSize} />
      )}

      <RoomCamera contentRef={contentRef} />
    </>
  );
}

// ========================================
// FLOATING ABOUT ME ROBOT BUTTON + POPUP
// ========================================

function AboutMeRobot() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="about-robot-container">

      {isOpen && (
        <div className="living-about-panel">

          <button
            type="button"
            className="about-close-button"
            onClick={() => setIsOpen(false)}
            aria-label="Close About Me"
          >
            ×
          </button>

          <span className="living-about-eyebrow">
            WELCOME TO MY WORLD
          </span>

          <h1>
            Hello, I'm
            <br />
            <span>Parvathi M S.</span>
          </h1>

          <h2>
            MCA Student · Aspiring Software Developer
          </h2>

          <p>
            I'm someone who loves exploring technology,
            learning new things and turning ideas into
            meaningful creations.
          </p>

          <p>
            With a background in Computer Applications,
            I'm particularly interested in software
            development, emerging technologies and
            machine learning.
          </p>

          <div className="living-about-interests">
            <span>TECHNOLOGY</span>
            <span>READING</span>
            <span>CREATIVE WRITING</span>
          </div>

          <div className="living-about-footer">
            <span>CURIOUS MIND. CREATIVE SOUL.</span>
            <span>ABOUT ME</span>
          </div>

        </div>
      )}

      <button
        type="button"
        className="about-robot-button"
        onClick={() => setIsOpen((previous) => !previous)}
        aria-label="Open About Me"
        aria-expanded={isOpen}
      >
        <span className="about-robot-antenna" />

        <span className="about-robot-face">
          <span className="about-robot-eye" />
          <span className="about-robot-eye" />
          <span className="about-robot-mouth" />
        </span>

        <span className="about-robot-label">
          {isOpen ? "CLOSE" : "ABOUT ME"}
        </span>
      </button>

    </div>
  );
}

// ========================================
// SIX CORRIDOR ROOMS
// ========================================

const roomItems = [
  {
    id: "journey",
    number: "01",
    title: "MY JOURNEY",
    subtitle: "Every chapter",
    color: "#e8bd79",
  },
  {
    id: "skills",
    number: "02",
    title: "SKILL LAB",
    subtitle: "Learn and create",
    color: "#f08b48",
  },
  {
    id: "projects",
    number: "03",
    title: "PROJECT STUDIO",
    subtitle: "Ideas into reality",
    color: "#e6a04b",
  },
  {
    id: "research",
    number: "04",
    title: "RESEARCH ROOM",
    subtitle: "Beyond the classroom",
    color: "#d99b6c",
  },
  {
    id: "creative",
    number: "05",
    title: "CREATIVE CORNER",
    subtitle: "Life beyond code",
    color: "#e9bd91",
  },
  {
    id: "contact",
    number: "06",
    title: "LET'S CONNECT",
    subtitle: "Start a conversation",
    color: "#f5a65c",
  },
];

// ========================================
// DOWNLOADED MULTI-DOOR CORRIDOR
// ========================================

function CorridorModel() {
  const { scene } = useModel(CORRIDOR_MODEL);

  const corridor = useMemo(() => {
    const model = prepareModel(scene);

    const bounds = new Box3().setFromObject(model);
    const center = bounds.getCenter(new Vector3());

    model.position.x -= center.x;
    model.position.z -= center.z;
    model.position.y -= bounds.min.y;

    return model;
  }, [scene]);

  return <primitive object={corridor} />;
}

// ========================================
// LABEL ABOVE EACH DOOR
// ========================================

function CorridorLabels({ onSelect }) {
  const labelPositions = [
    [-4.54, 2.85, 1.85],
    [-1.78, 2.85, -1.85],
    [0.99, 2.85, 1.85],
    [3.75, 2.85, -1.85],
    [6.52, 2.85, 1.85],
    [9.28, 2.85, -1.85],
  ];

  return (
    <>
      {roomItems.map((room, index) => (
        <Html
          key={room.id}
          position={labelPositions[index]}
          center
          distanceFactor={13}
          occlude={false}
          zIndexRange={[100, 0]}
        >
          <button
            type="button"
            className="corridor-door-label"
            style={{ "--room-color": room.color }}
            onClick={() => onSelect(room.id)}
          >
            <span>{room.number}</span>
            <strong>{room.title}</strong>
            <em>EXPLORE ↗</em>
          </button>
        </Html>
      ))}
    </>
  );
}

// ========================================
// FULL-SCREEN CORRIDOR CAMERA
// ========================================

function CorridorCamera() {
  const { camera, size } = useThree();

  useEffect(() => {
    camera.position.set(-8.8, 1.55, 0);
    camera.lookAt(10, 1.45, 0);

    camera.fov = 68;
    camera.aspect = size.width / size.height;
    camera.near = 0.05;
    camera.far = 150;

    camera.updateProjectionMatrix();
  }, [camera, size.width, size.height]);

  return null;
}

// ========================================
// CORRIDOR LIGHTING
// ========================================

function CorridorLighting() {
  return (
    <>
      <ambientLight intensity={1.25} />

      <directionalLight
        position={[0, 8, 5]}
        intensity={1.6}
        castShadow
      />

      <pointLight
        position={[-7, 2.7, 2]}
        color="#e69a58"
        intensity={1.2}
        distance={10}
      />

      <pointLight
        position={[0, 2.7, 2]}
        color="#f3b477"
        intensity={1.3}
        distance={12}
      />

      <pointLight
        position={[7, 2.7, 2]}
        color="#e69a58"
        intensity={1.2}
        distance={10}
      />
    </>
  );
}

// ========================================
// COMPLETE CORRIDOR
// ========================================

function RoomJourney({ onSelect }) {
  return (
    <>
      <CorridorModel />
      <CorridorLighting />
      <CorridorCamera />
      <CorridorLabels onSelect={onSelect} />
    </>
  );
}

// ========================================
// PORTFOLIO CONTENT
// ========================================

const sections = {
  journey: {
    title: "My Journey",
    subtitle: "Every chapter brought me here.",
    intro:
      "My academic journey has built my foundation in computing and strengthened my interest in developing technology-based solutions.",
    timeline: [
      {
        date: "2026 – Present",
        heading: "Master of Computer Applications",
        place: "Rajagiri College of Social Sciences (Autonomous)",
      },
      {
        date: "2023 – 2026",
        heading: "BSc Computer Applications (Triple Main)",
        place: "St. Teresa's College (Autonomous), Ernakulam",
        result: "CGPA: 9.04 / 10",
      },
      {
        date: "2021 – 2023",
        heading: "Higher Secondary",
        place: "SN Trust HSS, Cherthala",
        result: "90%",
      },
      {
        date: "2018 – 2021",
        heading: "SSLC",
        place: "St. Mary's GHS, Cherthala",
        result: "95%",
      },
    ],
    cards: [
      {
        heading: "NCC 'B' Certificate",
        body:
          "National Cadet Corps training and participation helped develop discipline, teamwork and a sense of responsibility.",
      },
    ],
  },

  skills: {
    title: "Skill Lab",
    subtitle: "A space for learning and creating.",
    intro:
      "My technical skills cover programming, web technologies, databases and machine learning. I'm continuing to strengthen these foundations through practice and projects.",
    groups: [
      {
        heading: "Programming languages",
        items: "Python · Java · C · C++ · SQL",
      },
      {
        heading: "Technologies",
        items: "Machine Learning · TensorFlow · HTML · CSS · MySQL",
      },
      {
        heading: "Tools",
        items: "Google Colab · Visual Studio Code",
      },
      {
        heading: "Core concepts",
        items: "Data Structures · OOP · DBMS · Problem Solving",
      },
      {
        heading: "Professional strengths",
        items: "Analytical Thinking · Teamwork · Communication",
      },
    ],
  },

  projects: {
    title: "Project Studio",
    subtitle: "Where ideas become reality.",
    intro:
      "My project work explores how machine learning can be applied to real-world problems, particularly in the field of medical image analysis.",
    cards: [
      {
        heading: "Automated Diagnosis of Moyamoya Disease",
        body:
          "Developed a Convolutional Neural Network (CNN)-based approach for automated diagnosis of Moyamoya disease using brain MRI images.",
      },
      {
        heading: "Machine learning",
        body:
          "Explored neural-network-based image analysis and the process of developing an image classification model.",
      },
      {
        heading: "Tools and technologies",
        body: "Python · CNN · Machine Learning · Google Colab",
      },
    ],
  },

  research: {
    title: "Research Room",
    subtitle: "Curiosity beyond the classroom.",
    intro:
      "My research explores the application of convolutional neural networks to medical image analysis and automated diagnosis.",
    cards: [
      {
        heading: "Published research paper",
        body:
          "Automated Diagnosis of Moyamoya Disease from Brain MRI Using Convolutional Neural Networks.",
      },
      {
        heading: "Publication",
        body:
          "Journal of Technology · Volume 14 · Issue 1 · January 2026.",
      },
      {
        heading: "Research focus",
        body:
          "Exploring the potential of deep learning and MRI image analysis to support automated medical diagnosis.",
      },
    ],
  },

  creative: {
    title: "Creative Corner",
    subtitle: "Experiences that shape me.",
    intro:
      "Not everything happens in front of a screen. Reading, writing and exploring new ideas help me bring a different perspective to the things I create.",
    cards: [
      {
        heading: "Reading",
        body:
          "Exploring stories, ideas and different perspectives through books.",
      },
      {
        heading: "Creative writing",
        body:
          "Putting thoughts into words and experimenting with ideas through writing.",
      },
      {
        heading: "Curiosity",
        body:
          "Finding inspiration in everyday experiences and bringing creativity into the things I build.",
      },
    ],
  },

  contact: {
    title: "Let's Connect",
    subtitle: "Every good idea starts somewhere.",
    intro:
      "I'm happy to connect with people who share an interest in technology, software development, learning and creative projects.",
    cards: [
      {
        heading: "Email",
        body: "parvathims137@gmail.com",
      },
      {
        heading: "Current focus",
        body:
          "Learning, building projects and growing as a software developer.",
      },
    ],
  },
};

// ========================================
// PORTFOLIO DETAIL CARD
// ========================================

function DetailCard({ item, index }) {
  return (
    <article
      className="portfolio-detail-card"
      style={{ "--card-index": index }}
    >
      <span className="detail-card-number">
        {String(index + 1).padStart(2, "0")}
      </span>

      <h3>{item.heading}</h3>
      <p>{item.body}</p>
    </article>
  );
}

// ========================================
// PORTFOLIO SECTION PAGE
// ========================================

function PortfolioSection({ section, onBack }) {
  const data = sections[section];

  if (!data) return null;

  return (
    <main className={`portfolio-section-screen room-${section}`}>
      <div className="section-grid-glow" />

      <div className="tech-particles">
        {Array.from({ length: 24 }).map((_, index) => (
          <span
            key={index}
            style={{ "--particle-index": index }}
          />
        ))}
      </div>

      <button
        className="section-back"
        onClick={onBack}
        type="button"
      >
        ← BACK TO ROOM GALLERY
      </button>

      <div className="section-robot">
        <span className="robot-eye" />
        <span className="robot-eye" />
      </div>

      <div className="section-scroll-area">
        <div className="section-content">
          <p className="section-eyebrow">
            PARVATHIVERSE / {data.title.toUpperCase()}
          </p>

          <h1>{data.title}</h1>
          <h2>{data.subtitle}</h2>

          <p className="section-intro">{data.intro}</p>

          {data.timeline && (
            <div className="education-timeline">
              {data.timeline.map((item) => (
                <article
                  className="timeline-item"
                  key={item.heading}
                >
                  <span className="timeline-dot" />
                  <span className="timeline-date">{item.date}</span>
                  <h3>{item.heading}</h3>
                  <p>{item.place}</p>
                  {item.result && <strong>{item.result}</strong>}
                </article>
              ))}
            </div>
          )}

          {data.groups && (
            <div className="skill-grid">
              {data.groups.map((group, index) => (
                <article
                  className="skill-card"
                  key={group.heading}
                  style={{ "--card-index": index }}
                >
                  <span>
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <h3>{group.heading}</h3>
                  <p>{group.items}</p>
                </article>
              ))}
            </div>
          )}

          {data.cards && (
            <div className="portfolio-detail-grid">
              {data.cards.map((item, index) => (
                <DetailCard
                  key={item.heading}
                  item={item}
                  index={index}
                />
              ))}
            </div>
          )}

          {section === "contact" && (
            <a
              className="resume-open-button"
              href="mailto:parvathims137@gmail.com"
            >
              SEND ME AN EMAIL ↗
            </a>
          )}
        </div>
      </div>
    </main>
  );
}

// ========================================
// CENTRE SCREEN ROOM SELECTION
// ========================================

function RoomSelection({ room, onEnter, onClose }) {
  if (!room) return null;

  return (
    <div
      className="corridor-selection-overlay"
      onClick={onClose}
    >
      <div
        className="corridor-selection-card"
        onClick={(event) => event.stopPropagation()}
      >
        <span className="selection-number">
          PARVATHIVERSE / ROOM {room.number}
        </span>

        <div
          className="selection-door-symbol"
          style={{ "--room-color": room.color }}
        >
          <span>{room.number}</span>
        </div>

        <h2 style={{ color: room.color }}>
          {room.title}
        </h2>

        <p>{room.subtitle}</p>

        <button
          className="selection-enter-button"
          type="button"
          onClick={onEnter}
        >
          ENTER ROOM <span>↗</span>
        </button>

        <button
          className="selection-back-button"
          type="button"
          onClick={onClose}
        >
          ← BACK TO CORRIDOR
        </button>
      </div>
    </div>
  );
}

function AboutMeWidget() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="living-about-widget">

      {isOpen && (
        <div className="living-about-panel">

          <button
            type="button"
            className="living-about-close"
            onClick={() => setIsOpen(false)}
          >
            ×
          </button>

          <span className="living-about-eyebrow">
            WELCOME TO MY WORLD
          </span>

          <h2>
            Hello, I'm
            <br />
            <span>Parvathi M S.</span>
          </h2>

          <h3>MCA Student · Aspiring Software Developer</h3>

          <p>
            I'm someone who loves exploring technology, learning new
            things and turning ideas into meaningful creations.
          </p>

          <p>
            With a background in Computer Applications, I'm particularly
            interested in software development, emerging technologies
            and machine learning.
          </p>

          <div className="living-about-interests">
            <span>TECHNOLOGY</span>
            <span>READING</span>
            <span>CREATIVE WRITING</span>
          </div>

          <div className="living-about-footer">
            CURIOUS MIND. CREATIVE SOUL.
          </div>

        </div>
      )}

      <button
        type="button"
        className="living-about-robot-button"
        onClick={() => setIsOpen((previous) => !previous)}
        aria-expanded={isOpen}
      >
        <span className="living-about-robot">
          <span className="living-about-robot-antenna" />

          <span className="living-about-robot-face">
            <i />
            <i />
          </span>
        </span>

        <span className="living-about-button-text">
          {isOpen ? "CLOSE" : "ABOUT ME"}
        </span>
      </button>

    </div>
  );
}

// ========================================
// MAIN WORLD
// ========================================

export default function World({
  onExit,
  mode: externalMode,
  onExplore,
  onBack,
}) {
  const [internalMode, setInternalMode] = useState(
    externalMode || "living"
  );

  const [activeSection, setActiveSection] = useState(null);
  const [selectedRoom, setSelectedRoom] = useState(null);

  useEffect(() => {
    if (externalMode) {
      setInternalMode(externalMode);
    }
  }, [externalMode]);

  const goToGallery = useCallback(() => {
    setInternalMode("gallery");
    setActiveSection(null);
    setSelectedRoom(null);
    onExplore?.();
  }, [onExplore]);

  const goToLivingRoom = useCallback(() => {
    setInternalMode("living");
    setActiveSection(null);
    setSelectedRoom(null);
    onBack?.();
  }, [onBack]);

  const selectSection = useCallback((id) => {
    const room = roomItems.find((item) => item.id === id);

    if (room && sections[id]) {
      setSelectedRoom(room);
    }
  }, []);

  const enterSelectedRoom = useCallback(() => {
    if (!selectedRoom) return;

    setActiveSection(selectedRoom.id);
    setSelectedRoom(null);
  }, [selectedRoom]);

  useEffect(() => {
    const handleExplore = () => goToGallery();

    window.addEventListener("parvathi-explore", handleExplore);

    return () => {
      window.removeEventListener("parvathi-explore", handleExplore);
    };
  }, [goToGallery]);

  return (
    <main className="house-world">
      {!activeSection && (
        <Canvas
          key={internalMode}
          className="hub-canvas"
          shadows
          dpr={[1, 1.75]}
          camera={{
            position: [0, 3, 8],
            fov: 45,
            near: 0.1,
            far: 200,
          }}
          gl={{
            antialias: true,
            alpha: false,
          }}
        >
          <color
            attach="background"
            args={["#17100b"]}
          />

          <ambientLight intensity={1.15} />

          <directionalLight
            position={[4, 8, 5]}
            intensity={2.2}
            castShadow
          />

          <pointLight
            position={[-3, 3, -2]}
            intensity={1.1}
            color="#ffad62"
          />

          <Suspense fallback={null}>
            {internalMode === "gallery" ? (
              <RoomJourney onSelect={selectSection} />
            ) : (
              <RoomContents />
            )}
          </Suspense>
        </Canvas>
        
      )}
      {!activeSection && internalMode === "living" && (
  <AboutMeWidget />
)}

      {activeSection && (
        <PortfolioSection
          section={activeSection}
          onBack={() => setActiveSection(null)}
        />
      )}

      {!activeSection && (
        <div className="hub-overlay">
          <button
            className="hub-explore"
            type="button"
            onClick={
              internalMode === "gallery"
                ? goToLivingRoom
                : goToGallery
            }
          >
            <span>
              {internalMode === "gallery"
                ? "BACK TO LIVING AREA"
                : "EXPLORE"}
            </span>

            <span className="hub-explore-arrow">
              {internalMode === "gallery" ? "↖" : "↗"}
            </span>
          </button>

          {onExit && (
            <button
              className="world-exit"
              type="button"
              onClick={onExit}
              aria-label="Back to introduction"
            >
              ← BACK TO INTRO
            </button>
          )}
        </div>
      )}

      {/* About Me robot appears only in the living room */}
      {!activeSection && internalMode === "living" && (
        <AboutMeRobot />
      )}

      {!activeSection && internalMode === "gallery" && (
        <RoomSelection
          room={selectedRoom}
          onEnter={enterSelectedRoom}
          onClose={() => setSelectedRoom(null)}
        />
      )}
    </main>
  );
}
