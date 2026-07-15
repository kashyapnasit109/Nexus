'use client';

import { Canvas, useFrame } from '@react-three/fiber';
import { MeshDistortMaterial, Sphere } from '@react-three/drei';
import { useRef } from 'react';
import * as THREE from 'three';

function AnimatedSphere({ color, position, speed, distort, radius }: any) {
    const meshRef = useRef<THREE.Mesh>(null!);

    useFrame((state) => {
        const t = state.clock.getElapsedTime();
        if (meshRef.current) {
            meshRef.current.rotation.x = t * 0.1;
            meshRef.current.rotation.y = t * 0.15;
            meshRef.current.position.y = position[1] + Math.sin(t * speed) * 0.5;
        }
    });

    return (
        <Sphere ref={meshRef} args={[radius, 64, 64]} position={position}>
            <MeshDistortMaterial
                color={color}
                envMapIntensity={1}
                clearcoat={1}
                clearcoatRoughness={0.1}
                metalness={0.5}
                roughness={0.2}
                distort={distort}
                speed={speed}
            />
        </Sphere>
    );
}

export default function NexusBackground() {
    const [mounted, setMounted] = (require('react')).useState(false);
    (require('react')).useEffect(() => { setMounted(true); }, []);

    if (!mounted) return <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', zIndex: -2, background: '#020108' }} />;

    return (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', zIndex: -2, pointerEvents: 'none', background: '#020108' }}>
            <Canvas camera={{ position: [0, 0, 5], fov: 45 }} gl={{ antialias: true, alpha: true }}>
                <ambientLight intensity={0.5} />
                <directionalLight position={[10, 10, 5]} intensity={1.5} color="#ffffff" />
                <directionalLight position={[-10, -10, -5]} intensity={1} color="#6d28d9" />
                <pointLight position={[0, 5, 0]} intensity={2} color="#3b82f6" />

                {/* Core Purple Sphere - Top Left */}
                <AnimatedSphere
                    color="#6d28d9"
                    position={[-3, 2, -2]}
                    radius={2.5}
                    speed={0.2}
                    distort={0.4}
                />

                {/* Blue Aura Sphere - Bottom Right */}
                <AnimatedSphere
                    color="#3b82f6"
                    position={[3, -2, -3]}
                    radius={3}
                    speed={0.3}
                    distort={0.5}
                />
            </Canvas>
            {/* Deep Space Black Overlay to blend edges */}
            <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', background: 'radial-gradient(circle at center, transparent 0%, #020108 80%)', mixBlendMode: 'multiply' }} />
        </div>
    );
}
