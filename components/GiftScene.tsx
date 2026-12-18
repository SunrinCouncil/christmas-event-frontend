"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

const RED = 0x8c0f1b;
const RED_LID = 0xc01a28;
const RED_RIM = 0x8f0f1a;
const GOLD = 0xe8b04b;

type Props = {
    /** 0 = 단단히 묶임, 1 = 리본이 다 풀린 직전. 인트로 스와이프가 이 값을 움직인다. */
    ribbon?: number;
    /** true가 되면 리본이 떨어지고 뚜껑이 열린다. */
    open?: boolean;
};

// 메인 화면의 선물 상자. 움직임을 줄이려는 설정에서는 한 프레임만 그린다.
export default function GiftScene({ ribbon = 0, open = false }: Props) {
    const hostRef = useRef<HTMLDivElement>(null);
    const ribbonRef = useRef(ribbon);
    const openRef = useRef(open);

    useEffect(() => {
        ribbonRef.current = ribbon;
    }, [ribbon]);

    useEffect(() => {
        openRef.current = open;
    }, [open]);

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
            camera.position.set(0, 0.85, 4.9);
            camera.lookAt(0, -0.24, 0);

            scene.add(new THREE.HemisphereLight(0xffffff, 0xe8e2d6, 0.25));

            const key = new THREE.DirectionalLight(0xffffff, 1.0);
            key.position.set(3, 4.5, 5);
            scene.add(key);

            const rim = new THREE.DirectionalLight(0xffc342, 0.35);
            rim.position.set(-3.5, 1.2, -4);
            scene.add(rim);

            // 종이 질감: 아주 옅은 입자 노이즈
            const grainCanvas = document.createElement("canvas");
            grainCanvas.width = 128;
            grainCanvas.height = 128;
            const grainCtx = grainCanvas.getContext("2d");
            if (grainCtx) {
                grainCtx.fillStyle = "#ffffff";
                grainCtx.fillRect(0, 0, 128, 128);
                for (let i = 0; i < 2600; i += 1) {
                    const shade = 205 + Math.floor(Math.random() * 50);
                    grainCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
                    grainCtx.fillRect(
                        Math.random() * 128,
                        Math.random() * 128,
                        1,
                        1,
                    );
                }
            }
            const grain = new THREE.CanvasTexture(grainCanvas);
            grain.wrapS = THREE.RepeatWrapping;
            grain.wrapT = THREE.RepeatWrapping;
            grain.repeat.set(2, 2);

            const paperWrap = new THREE.MeshStandardMaterial({
                color: RED,
                map: grain,
                roughness: 0.58,
                metalness: 0,
                envMapIntensity: 0.3,
            });
            const lidMat = new THREE.MeshStandardMaterial({
                color: RED_LID,
                map: grain,
                roughness: 0.54,
                metalness: 0,
                envMapIntensity: 0.3,
            });
            const rimMat = new THREE.MeshStandardMaterial({
                color: RED_RIM,
                roughness: 0.62,
                envMapIntensity: 0.25,
            });
            const goldMat = new THREE.MeshPhysicalMaterial({
                color: GOLD,
                roughness: 0.3,
                metalness: 0.85,
                clearcoat: 1,
                clearcoatRoughness: 0.25,
                transparent: true,
            });

            const gift = new THREE.Group();
            const BODY_H = 1.35;

            const body = new THREE.Mesh(
                new RoundedBoxGeometry(1.6, BODY_H, 1.6, 4, 0.045),
                paperWrap,
            );
            body.position.y = -BODY_H / 2;
            gift.add(body);

            // 뚜껑을 열면 드러나는 안쪽 (빈 상자)
            const inside = new THREE.Mesh(
                new THREE.PlaneGeometry(1.48, 1.48),
                new THREE.MeshBasicMaterial({ color: 0x4a0a12 }),
            );
            inside.rotation.x = -Math.PI / 2;
            inside.position.y = 0.012;
            gift.add(inside);

            const lidGroup = new THREE.Group();

            const rimSlab = new THREE.Mesh(
                new RoundedBoxGeometry(1.84, 0.1, 1.84, 3, 0.03),
                rimMat,
            );
            const slab = new THREE.Mesh(
                new RoundedBoxGeometry(1.78, 0.2, 1.78, 4, 0.045),
                lidMat,
            );
            slab.position.y = 0.15;
            lidGroup.add(rimSlab, slab);
            gift.add(lidGroup);

            // 리본은 통째로 한 그룹. 인트로에서 이 그룹이 풀려 떨어진다.
            const ribbonGroup = new THREE.Group();

            const BAND = 0.34;
            const bandFront = new THREE.Mesh(
                new THREE.BoxGeometry(BAND, BODY_H + 0.02, 1.64),
                goldMat,
            );
            bandFront.position.y = -BODY_H / 2;
            const bandSide = new THREE.Mesh(
                new THREE.BoxGeometry(1.64, BODY_H + 0.02, BAND),
                goldMat,
            );
            bandSide.position.y = -BODY_H / 2;
            ribbonGroup.add(bandFront, bandSide);

            const lidBandFront = new THREE.Mesh(
                new THREE.BoxGeometry(BAND, 0.28, 1.8),
                goldMat,
            );
            lidBandFront.position.y = 0.15;
            const lidBandSide = new THREE.Mesh(
                new THREE.BoxGeometry(1.8, 0.28, BAND),
                goldMat,
            );
            lidBandSide.position.y = 0.15;
            ribbonGroup.add(lidBandFront, lidBandSide);

            for (const side of [-1, 1]) {
                // 큰 고리: 매듭에서 나와 밖으로 돌아 들어오는 곡선
                const bigCurve = new THREE.CatmullRomCurve3([
                    new THREE.Vector3(side * 0.04, 0.36, 0),
                    new THREE.Vector3(side * 0.22, 0.52, 0.06),
                    new THREE.Vector3(side * 0.44, 0.43, 0),
                    new THREE.Vector3(side * 0.37, 0.27, -0.04),
                    new THREE.Vector3(side * 0.06, 0.34, 0),
                ]);
                const big = new THREE.Mesh(
                    new THREE.TubeGeometry(bigCurve, 48, 0.058, 12, false),
                    goldMat,
                );
                big.scale.set(1, 1, 0.72);
                ribbonGroup.add(big);

                // 작은 고리: 큰 고리 위로 한 겹 더
                const smallCurve = new THREE.CatmullRomCurve3([
                    new THREE.Vector3(side * 0.03, 0.4, 0),
                    new THREE.Vector3(side * 0.12, 0.6, 0.03),
                    new THREE.Vector3(side * 0.25, 0.54, 0),
                    new THREE.Vector3(side * 0.17, 0.41, -0.03),
                    new THREE.Vector3(side * 0.04, 0.39, 0),
                ]);
                const small = new THREE.Mesh(
                    new THREE.TubeGeometry(smallCurve, 40, 0.046, 10, false),
                    goldMat,
                );
                small.scale.set(1, 1, 0.72);
                ribbonGroup.add(small);

                const tail = new THREE.Mesh(
                    new THREE.BoxGeometry(0.13, 0.42, 0.02),
                    goldMat,
                );
                tail.position.set(side * 0.17, -0.04, 0.93);
                tail.rotation.set(-0.06, side * 0.1, side * 0.14);
                ribbonGroup.add(tail);
            }

            const knot = new THREE.Mesh(
                new THREE.SphereGeometry(0.1, 24, 18),
                goldMat,
            );
            knot.position.y = 0.35;
            ribbonGroup.add(knot);

            gift.add(ribbonGroup);
            gift.rotation.x = -0.06;
            scene.add(gift);

            // 바닥 그림자: 상자가 뜬 느낌을 없앤다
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
                gradient.addColorStop(0, "rgba(25,31,40,0.26)");
                gradient.addColorStop(0.55, "rgba(25,31,40,0.1)");
                gradient.addColorStop(1, "rgba(25,31,40,0)");
                shadowCtx.fillStyle = gradient;
                shadowCtx.fillRect(0, 0, 128, 128);
                const shadow = new THREE.Mesh(
                    new THREE.PlaneGeometry(2.7, 2.7),
                    new THREE.MeshBasicMaterial({
                        map: new THREE.CanvasTexture(shadowCanvas),
                        transparent: true,
                        depthWrite: false,
                    }),
                );
                shadow.rotation.x = -Math.PI / 2;
                shadow.position.y = -BODY_H - 0.02;
                scene.add(shadow);
            }

            // 눈: 천천히 내려오고 바닥에 닿으면 위로 돌아간다
            const SNOW = 90;
            const positions = new Float32Array(SNOW * 3);
            for (let i = 0; i < SNOW; i += 1) {
                positions[i * 3] = (Math.random() - 0.5) * 5.2;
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
                    color: 0xc7d3e2,
                    size: 0.03,
                    transparent: true,
                    opacity: 0.9,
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
                // 세로로 긴 무대에서는 상자가 잘리지 않게 카메라를 뒤로 물린다.
                camera.position.z = Math.max(
                    4.9,
                    1.25 / (Math.tan(Math.PI / 12) * aspect),
                );
                camera.updateProjectionMatrix();
            };
            resize();

            observer = new ResizeObserver(resize);
            observer.observe(host);

            const still = window.matchMedia(
                "(prefers-reduced-motion: reduce)",
            ).matches;
            const clock = new THREE.Clock();

            const draw = () => {
                const elapsed = clock.getElapsedTime();
                const pull = Math.min(Math.max(ribbonRef.current, 0), 1);
                const opened = openRef.current;

                gift.rotation.y = 0.5 + Math.sin(elapsed * 0.55) * 0.5;
                gift.position.y = Math.sin(elapsed * 0.9) * 0.07;
                // 당기는 동안 상자가 살짝 떨린다
                gift.rotation.z =
                    Math.sin(elapsed * 1.1) * 0.025 +
                    Math.sin(elapsed * 26) * 0.012 * pull;

                const ribbonTarget = opened ? -2.6 : -0.04 * pull;
                ribbonGroup.position.y +=
                    (ribbonTarget - ribbonGroup.position.y) * 0.1;
                ribbonGroup.rotation.z +=
                    ((opened ? 0.9 : Math.sin(pull * 9) * 0.06 * pull) -
                        ribbonGroup.rotation.z) *
                    0.1;
                goldMat.opacity += ((opened ? 0 : 1) - goldMat.opacity) * 0.1;

                const lidTarget = opened
                    ? -0.06
                    : Math.max(0, Math.sin(elapsed * 0.55)) * 0.035;
                lidGroup.position.y += (lidTarget - lidGroup.position.y) * 0.09;
                const lidZ = opened ? -0.9 : 0;
                lidGroup.position.z += (lidZ - lidGroup.position.z) * 0.09;
                lidGroup.rotation.x +=
                    ((opened ? -1.15 : 0) - lidGroup.rotation.x) * 0.09;

                const drops = snowGeometry.attributes
                    .position as THREE.BufferAttribute;
                for (let i = 0; i < SNOW; i += 1) {
                    drops.setY(i, drops.getY(i) - 0.004 - (i % 5) * 0.0006);
                    if (drops.getY(i) < -1.6) drops.setY(i, 2.6);
                }
                drops.needsUpdate = true;

                if (!document.hidden) renderer.render(scene!, camera);
                frame = requestAnimationFrame(draw);
            };

            if (still) {
                gift.rotation.y = 0.5;
                if (openRef.current) {
                    ribbonGroup.visible = false;
                    lidGroup.position.y = -0.06;
                    lidGroup.position.z = -0.9;
                    lidGroup.rotation.x = -1.15;
                }
                renderer.render(scene, camera);
            } else {
                frame = requestAnimationFrame(draw);
            }
        } catch (error) {
            console.error("선물 상자를 그리지 못했습니다:", error);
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
