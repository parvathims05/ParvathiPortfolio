
import {
  Suspense,
  useEffect,
  useMemo,
  useRef,
} from "react";

import {
  Canvas,
  useFrame,
} from "@react-three/fiber";

import {
  useGLTF,
  useAnimations,
} from "@react-three/drei";

import {
  Box3,
  Vector3,
  LoopRepeat,
} from "three";

// Correct model path for GitHub Pages
const ROBOT_MODEL = `${import.meta.env.BASE_URL}models/robot-animated.glb`;


function RobotModel() {
  const group = useRef();

  const { scene, animations } = useGLTF(ROBOT_MODEL);

  // Clone the model so its animation can be controlled safely
  const model = useMemo(() => scene.clone(true), [scene]);

  const { actions } = useAnimations(animations, group);

  // Automatically resize and center the robot
  const modelSettings = useMemo(() => {
    const box = new Box3().setFromObject(model);
    const size = new Vector3();
    const center = new Vector3();

    box.getSize(size);
    box.getCenter(center);

    const scale = size.y > 0 ? 2 / size.y : 1;

    return {
      scale,
      center,
    };
  }, [model]);

  // Start the robot animation
  useEffect(() => {
    const firstAction = Object.values(actions)[0];

    if (firstAction) {
      firstAction.reset();
      firstAction.setLoop(LoopRepeat, Infinity);
      firstAction.fadeIn(0.5);
      firstAction.play();
    }

    return () => {
      if (firstAction) {
        firstAction.fadeOut(0.3);
      }
    };
  }, [actions]);

  // Move the robot around the text area
  useFrame(({ clock, viewport }) => {
    if (!group.current) return;

    const time = clock.elapsedTime;

    const centerX = -viewport.width * 0.24;
    const centerY = -0.1;

    const radiusX = viewport.width * 0.17;
    const radiusY = viewport.height * 0.22;

    group.current.position.x =
      centerX + Math.cos(time * 0.65) * radiusX;

    group.current.position.y =
      centerY + Math.sin(time * 0.9) * radiusY;

    group.current.position.z = 0;

    // Slight turning while walking
    group.current.rotation.y =
      Math.cos(time * 0.65) > 0 ? 0 : Math.PI;
  });

  return (
    <group ref={group}>
      <primitive
        object={model}
        scale={modelSettings.scale}
        position={[
          -modelSettings.center.x * modelSettings.scale,
          -modelSettings.center.y * modelSettings.scale,
          -modelSettings.center.z * modelSettings.scale,
        ]}
      />
    </group>
  );
}


function IntroRobot() {
  return (
    <div className="intro-robot">
      <Canvas
        orthographic
        camera={{
          position: [0, 0, 10],
          zoom: 70,
          near: 0.1,
          far: 100,
        }}
        style={{
          width: "100%",
          height: "100%",
          pointerEvents: "none",
        }}
      >
        <ambientLight intensity={1.5} />

        <directionalLight
          position={[5, 5, 5]}
          intensity={2}
        />

        <Suspense fallback={null}>
          <RobotModel />
        </Suspense>
      </Canvas>
    </div>
  );
}


// Preload the robot model using the correct base path
useGLTF.preload(ROBOT_MODEL);

export default IntroRobot;
