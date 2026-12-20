"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

const GREEN = 0x157a3a;
const SNOW = 0xf2f7ff;
const GOLD = 0xffc63d;
const TRUNK = 0x6b4226;

type Props = {
    /** 0 = 꺼짐, 1 = 다 켜지기 직전. 인트로 스와이프가 이 값을 움직인다. */
    charge?: number;
    /** true가 되면 트리 전체에 불이 들어오고 별이 빛난다. */
    lit?: boolean;
};

// 포스터의 눈 쌓인 트리. 움직임을 줄이려는 설정에서는 한 프레임만 그린다.
export default function TreeScene({ charge = 0, lit = false }: Props) {
    const hostRef = useRef<HTMLDivElement>(null);
    const chargeRef = useRef(charge);
    const litRef = useRef(lit);

    useEffect(() => {
        chargeRef.current = charge;
    }, [charge]);

    useEffect(() => {
        litRef.current = lit;
    }, [lit]);

    useEffect(() => {
        const host = hostRef.current;
        if (!host) return;

        let renderer: THREE.WebGLRenderer;
        try {
            renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        } catch (error) {
            console.error("WebGL을 시작하지 못했습니다:", error);
            return;
        }

        let frame = 0;
        let observer: ResizeObserver | null = null;
        let pmrem: THREE.PMREMGenerator | null = null;
        let scene: THREE.Scene | null = null;
        let disposed = false;

        const cleanup = () => {
            if (disposed) return;
            disposed = true;
            cancelAnimationFrame(frame);
            observer?.disconnect();
            pmrem?.dispose();
            scene?.environment?.dispose();
            scene?.traverse((object) => {
                const mesh = object as THREE.Mesh;
                mesh.geometry?.dispose();
                const material = mesh.material;
                if (Array.isArray(material)) material.forEach((m) => m.dispose());
                else material?.dispose();
            });
            renderer.dispose();
            renderer.domElement.remove();
        };

        // 3D는 장식이다. 어떤 이유로 실패해도 페이지는 그대로 떠야 한다.
        try {
            renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
            renderer.domElement.style.display = "block";
            host.appendChild(renderer.domElement);

            scene = new THREE.Scene();

            try {
                pmrem = new THREE.PMREMGenerator(renderer);
                const room = new RoomEnvironment();
                scene.environment = pmrem.fromScene(room, 0.04).texture;
                room.dispose();
            } catch (envError) {
                console.error("환경 반사를 만들지 못했습니다:", envError);
            }

            const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
            camera.position.set(0, 0.55, 6.1);
            camera.lookAt(0, -0.2, 0);

            scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x2a3a6b, 0.9));

            const key = new THREE.DirectionalLight(0xffffff, 1.5);
            key.position.set(3, 5, 4.5);
            scene.add(key);

            const rim = new THREE.DirectionalLight(0xffd76a, 0.5);
            rim.position.set(-3.5, 2, -3);
            scene.add(rim);

            const tree = new THREE.Group();

            // 트리 아래 부드러운 그림자 (밤하늘 위에 뜬 느낌을 없앤다)
            const shadowCanvas = document.createElement("canvas");
            shadowCanvas.width = 128;
            shadowCanvas.height = 128;
            const shadowCtx = shadowCanvas.getContext("2d");
            if (shadowCtx) {
                const gradient = shadowCtx.createRadialGradient(
                    64,
                    64,
                    0,
                    64,
                    64,
                    64,
                );
                gradient.addColorStop(0, "rgba(4,8,26,0.55)");
                gradient.addColorStop(0.55, "rgba(4,8,26,0.22)");
                gradient.addColorStop(1, "rgba(4,8,26,0)");
                shadowCtx.fillStyle = gradient;
                shadowCtx.fillRect(0, 0, 128, 128);
                const shadow = new THREE.Mesh(
                    new THREE.PlaneGeometry(2.8, 2.8),
                    new THREE.MeshBasicMaterial({
                        map: new THREE.CanvasTexture(shadowCanvas),
                        transparent: true,
                        depthWrite: false,
                    }),
                );
                shadow.rotation.x = -Math.PI / 2;
                shadow.position.y = -1.52;
                scene.add(shadow);
            }

            // 줄기
            const trunkMat = new THREE.MeshStandardMaterial({
                color: TRUNK,
                roughness: 0.8,
            });
            const trunk = new THREE.Mesh(
                new THREE.CylinderGeometry(0.17, 0.22, 0.55, 24),
                trunkMat,
            );
            trunk.position.y = -1.3;
            tree.add(trunk);

            const greenMat = new THREE.MeshStandardMaterial({
                color: GREEN,
                roughness: 0.7,
                envMapIntensity: 0.15,
            });
            const snowMat = new THREE.MeshStandardMaterial({
                color: SNOW,
                roughness: 0.85,
                envMapIntensity: 0.1,
            });

            // 아래에서 위로 쌓이는 초록 가지 6단 + 눈 덮개
            const tierSpecs = [
                { radius: 1.08, y: -1.05, height: 0.62 },
                { radius: 0.93, y: -0.7, height: 0.56 },
                { radius: 0.78, y: -0.37, height: 0.5 },
                { radius: 0.62, y: -0.06, height: 0.44 },
                { radius: 0.46, y: 0.22, height: 0.4 },
                { radius: 0.3, y: 0.47, height: 0.36 },
            ];

            for (const tier of tierSpecs) {
                const branch = new THREE.Mesh(
                    new THREE.ConeGeometry(tier.radius, tier.height, 40),
                    greenMat,
                );
                branch.position.y = tier.y;
                tree.add(branch);

                const snowCap = new THREE.Mesh(
                    new THREE.ConeGeometry(
                        tier.radius * 0.82,
                        tier.height * 0.46,
                        40,
                    ),
                    snowMat,
                );
                snowCap.position.y = tier.y + tier.height * 0.26;
                tree.add(snowCap);
            }

            // 전구 후광 텍스처 (방사형 그라데이션)
            const glowCanvas = document.createElement("canvas");
            glowCanvas.width = 64;
            glowCanvas.height = 64;
            const glowCtx = glowCanvas.getContext("2d");
            if (glowCtx) {
                const gradient = glowCtx.createRadialGradient(32, 32, 0, 32, 32, 32);
                gradient.addColorStop(0, "rgba(255, 224, 150, 1)");
                gradient.addColorStop(0.35, "rgba(255, 190, 80, 0.55)");
                gradient.addColorStop(1, "rgba(255, 170, 40, 0)");
                glowCtx.fillStyle = gradient;
                glowCtx.fillRect(0, 0, 64, 64);
            }
            const glowMat = new THREE.SpriteMaterial({
                map: new THREE.CanvasTexture(glowCanvas),
                blending: THREE.AdditiveBlending,
                transparent: true,
                depthWrite: false,
            });

            // 전구: 스와이프한 만큼 아래층에서 위층으로 차례로 켜진다
            const ledGeometry = new THREE.SphereGeometry(0.065, 14, 12);
            const ledMaterials: THREE.MeshStandardMaterial[] = [];
            const ledSprites: THREE.Sprite[] = [];
            const ledsPerTier = 5;
            const ledCount = ledsPerTier * tierSpecs.length;
            for (let i = 0; i < ledCount; i += 1) {
                const tierIndex = Math.floor(i / ledsPerTier);
                const tier = tierSpecs[tierIndex];
                const inTier = i % ledsPerTier;
                const angle = (inTier / ledsPerTier) * Math.PI * 2 + tierIndex * 0.7;
                const ring = 0.72 + ((inTier * 17 + tierIndex * 11) % 20) / 100;
                const material = new THREE.MeshStandardMaterial({
                    // 꺼진 전구는 어둡게 보이고, 켜지면 밝은 노란색으로 변한다
                    color: 0x55523f,
                    emissive: 0xffb300,
                    emissiveIntensity: 0,
                    roughness: 0.4,
                });
                ledMaterials.push(material);

                const led = new THREE.Mesh(ledGeometry, material);
                led.position.set(
                    Math.cos(angle) * tier.radius * ring,
                    tier.y - tier.height * 0.08,
                    Math.sin(angle) * tier.radius * ring,
                );
                const sprite = new THREE.Sprite(glowMat);
                sprite.scale.setScalar(0);
                led.add(sprite);
                ledSprites.push(sprite);
                tree.add(led);
            }

            // 전구가 켜질수록 트리 주변을 밝히는 따뜻한 점광
            const glowLight = new THREE.PointLight(0xffc86b, 0, 5, 1.5);
            glowLight.position.set(0, 0.1, 1.1);
            scene.add(glowLight);

            // 꼭대기 별
            const starShape = new THREE.Shape();
            const spikes = 5;
            const outer = 0.27;
            const inner = 0.115;
            for (let i = 0; i < spikes * 2; i += 1) {
                const radius = i % 2 === 0 ? outer : inner;
                // y축이 위쪽이므로 +90°에서 시작해야 꼭짓점 하나가 위를 향한다
                const angle = (i / (spikes * 2)) * Math.PI * 2 + Math.PI / 2;
                const x = Math.cos(angle) * radius;
                const y = Math.sin(angle) * radius;
                if (i === 0) starShape.moveTo(x, y);
                else starShape.lineTo(x, y);
            }
            starShape.closePath();

            const starMat = new THREE.MeshStandardMaterial({
                // 처음에는 꺼진 별처럼 어둡게 두고, 스와이프/불 켜짐에 따라 금색으로 밝힌다.
                color: 0x4b4426,
                emissive: 0xffb300,
                emissiveIntensity: 0,
                roughness: 0.45,
                metalness: 0.3,
            });
            // 베벨을 크게 준 단일 3D 별: 어느 각도에서도 깔끔한 별 모양이 유지된다.
            const starGeometry = new THREE.ExtrudeGeometry(starShape, {
                depth: 0.08,
                bevelEnabled: true,
                bevelThickness: 0.07,
                bevelSize: 0.06,
                bevelSegments: 3,
                curveSegments: 4,
            });
            const star = new THREE.Mesh(starGeometry, starMat);
            star.position.set(0, 0.88, -0.08);
            tree.add(star);

            tree.rotation.x = -0.04;
            scene.add(tree);

            // 눈: 천천히 내려오고 바닥에 닿으면 위로 돌아간다
            const SNOW_COUNT = 90;
            const positions = new Float32Array(SNOW_COUNT * 3);
            for (let i = 0; i < SNOW_COUNT; i += 1) {
                positions[i * 3] = (Math.random() - 0.5) * 5.4;
                positions[i * 3 + 1] = Math.random() * 4 - 1.4;
                positions[i * 3 + 2] = (Math.random() - 0.5) * 2.4 - 0.6;
            }
            const snowGeometry = new THREE.BufferGeometry();
            snowGeometry.setAttribute(
                "position",
                new THREE.BufferAttribute(positions, 3),
            );
            const snow = new THREE.Points(
                snowGeometry,
                new THREE.PointsMaterial({
                    color: 0xffffff,
                    size: 0.035,
                    transparent: true,
                    opacity: 0.85,
                    depthWrite: false,
                }),
            );
            scene.add(snow);

            const resize = () => {
                const { clientWidth, clientHeight } = host;
                if (!clientWidth || !clientHeight) return;
                renderer.setSize(clientWidth, clientHeight);

                const aspect = clientWidth / clientHeight;
                camera.aspect = aspect;
                // 세로가 긴 화면에서는 폭에 맞춰, 가로가 긴 화면에서는 높이에 맞춰 트리 전체가 들어오게 한다.
                camera.position.z = Math.max(
                    6.1,
                    1.45 / (Math.tan(Math.PI / 12) * aspect),
                );
                camera.updateProjectionMatrix();
            };
            resize();

            observer = new ResizeObserver(resize);
            observer.observe(host);

            const starDim = new THREE.Color(0x4b4426);
            const starBright = new THREE.Color(GOLD);
            const ledDim = new THREE.Color(0x55523f);
            const ledBright = new THREE.Color(0xfff3c4);

            const still = window.matchMedia(
                "(prefers-reduced-motion: reduce)",
            ).matches;
            const clock = new THREE.Clock();
            let spin = 0;

            const draw = () => {
                const elapsed = clock.getElapsedTime();
                const pull = Math.min(Math.max(chargeRef.current, 0), 1);
                const isLit = litRef.current;

                // 스와이프한 만큼 트리가 한 바퀴 돌고, 다 켜지면 계속 천천히 돈다.
                if (isLit) {
                    spin += 0.012;
                } else {
                    spin = pull * Math.PI * 2;
                }
                tree.rotation.y = spin;
                tree.rotation.z = isLit ? Math.sin(elapsed * 0.8) * 0.015 : 0;
                tree.position.y = Math.sin(elapsed * 0.9) * 0.02;

                // 별은 트리와 함께 돌고, 불이 켜지면 살짝 커졌다 작아진다
                star.rotation.y = Math.sin(elapsed * 1.1) * 0.12;
                star.scale.setScalar(
                    isLit ? 1 + Math.sin(elapsed * 2.2) * 0.05 : 1,
                );

                for (let i = 0; i < ledMaterials.length; i += 1) {
                    const order = i / ledMaterials.length;
                    const raw = isLit
                        ? 0.95 + Math.sin(elapsed * 3.4 + i * 1.7) * 0.3
                        : Math.max(0, Math.min(1, (pull - order * 0.85) * 4));
                    const level = Math.min(1, raw);
                    ledMaterials[i].color.copy(ledDim).lerp(ledBright, level);
                    ledMaterials[i].emissiveIntensity = level * 2.8;
                    ledSprites[i].scale.setScalar(level * 0.27);
                }

                const glow = isLit
                    ? 3.6 + Math.sin(elapsed * 2.2) * 0.5
                    : pull * 3.6;
                glowLight.intensity += (glow - glowLight.intensity) * 0.12;

                // 별: 스와이프 시작부터 끝까지 서서히 금색으로 밝아진다
                const starLevel = isLit ? 1 : Math.min(1, pull);
                starMat.color.copy(starDim).lerp(starBright, starLevel);
                starMat.emissiveIntensity = isLit
                    ? 1.8 + Math.sin(elapsed * 2.4) * 0.4
                    : starLevel * 1.6;

                const drops = snowGeometry.attributes
                    .position as THREE.BufferAttribute;
                for (let i = 0; i < SNOW_COUNT; i += 1) {
                    drops.setY(i, drops.getY(i) - 0.004 - (i % 5) * 0.0006);
                    if (drops.getY(i) < -1.5) drops.setY(i, 2.6);
                }
                drops.needsUpdate = true;

                if (!document.hidden) renderer.render(scene!, camera);
                frame = requestAnimationFrame(draw);
            };

            if (still) {
                tree.rotation.z = 0;
                if (litRef.current) {
                    ledMaterials.forEach((material, index) => {
                        material.color.copy(ledBright);
                        material.emissiveIntensity = 2.6;
                        ledSprites[index].scale.setScalar(0.27);
                    });
                    starMat.emissiveIntensity = 1.8;
                    starMat.color.copy(starBright);
                    glowLight.intensity = 3.6;
                }
                renderer.render(scene, camera);
            } else {
                frame = requestAnimationFrame(draw);
            }
        } catch (error) {
            console.error("트리를 그리지 못했습니다:", error);
            cleanup();
        }

        return cleanup;
    }, []);

    return (
        <div
            ref={hostRef}
            className="h-full w-full overflow-hidden [&>canvas]:h-full [&>canvas]:w-full"
            aria-hidden
        />
    );
}
