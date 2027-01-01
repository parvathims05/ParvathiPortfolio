
import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { useAnimations, useGLTF } from "@react-three/drei";
import { Box3, LoopRepeat, Vector3 } from "three";

function WalkingIntroRobot() {
  const group = useRef();

  const { scene, animations } =useGLTF(`${import.meta.env.BASE_URL}models/robot-animated.glb`)
  ;

  const { actions } = useAnimations(animations, group);

  // Increase robot size.
  const modelScale = useMemo(() => {
    const bounds = new Box3().setFromObject(scene);
    const size = new Vector3();
    bounds.getSize(size);

    return size.y ? 2.0 / size.y : 1;
  }, [scene]);

  useEffect(() => {
    const availableActions = Object.values(actions);

    if (availableActions.length > 0) {
      const walkAction = availableActions[0];

      walkAction.reset();
      walkAction.setLoop(LoopRepeat, Infinity);
      walkAction.play();
    }

    return () => {
      Object.values(actions).forEach(action => action.stop());
    };
  }, [actions]);

  // Walk around the text area only.
  useFrame((state) => {
    if (!group.current) return;

    const time = state.clock.elapsedTime;

    const width = state.size.width / 70;
    const height = state.size.height / 70;

    // Keep the robot on the left side.
    const centerX = -width * 0.24;
    const centerY = -0.1;

    // Smaller walking area to avoid the portrait.
    const radiusX = width * 0.17;
    const radiusY = height * 0.22;

    const x =
      centerX + Math.sin(time * 0.45) * radiusX;

    const y =
      centerY + Math.cos(time * 0.7) * radiusY;

    group.current.position.set(x, y, 0);

    // Turn as the robot changes direction.
    const direction = Math.cos(time * 0.45);

    group.current.rotation.y =
      direction >= 0 ? Math.PI / 2 : -Math.PI / 2;
  });

  return (
    <group ref={group} scale={modelScale}>
      <primitive object={scene} />
    </group>
  );
}

export default function IntroRobot() {
  return (
    <div className="intro-robot-layer">
      <Canvas
        orthographic
        camera={{
          position: [0, 0, 10],
          zoom: 70,
          near: 0.1,
          far: 100
        }}
        gl={{
          alpha: true,
          antialias: true
        }}
      >
        <ambientLight intensity={1.8} />

        <directionalLight
          position={[3, 5, 5]}
          intensity={2}
        />

        <WalkingIntroRobot />
      </Canvas>
    </div>
  );
}

useGLTF(`${import.meta.env.BASE_URL}models/robot-animated.glb`)
