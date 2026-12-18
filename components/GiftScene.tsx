"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

const RED = 0xc9182b;
const RED_LID = 0xd51f31;
const RED_RIM = 0xa8121f;
const GOLD = 0xe8b04b;

// 메인 화면의 선물 상자. 움직임을 줄이려는 설정에서는 한 프레임만 그린다.
export default function GiftScene() {
    const hostRef = useRef<HTMLDivElement>(null);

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

        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.domElement.style.display = "block";
        host.appendChild(renderer.domElement);

        const scene = new THREE.Scene();
        const pmrem = new THREE.PMREMGenerator(renderer);
        scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

        const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
        camera.position.set(0, 0.85, 4.9);
        camera.lookAt(0, -0.24, 0);

        scene.add(new THREE.HemisphereLight(0xffffff, 0xe8e2d6, 0.5));

        const key = new THREE.DirectionalLight(0xffffff, 1.7);
        key.position.set(3, 4.5, 5);
        scene.add(key);

        const rim = new THREE.DirectionalLight(0xffc342, 0.7);
        rim.position.set(-3.5, 1.2, -4);
        scene.add(rim);

        const paperWrap = new THREE.MeshStandardMaterial({
            color: RED,
            roughness: 0.55,
            metalness: 0,
        });
        const lidMat = new THREE.MeshStandardMaterial({
            color: RED_LID,
            roughness: 0.5,
            metalness: 0,
        });
        const rimMat = new THREE.MeshStandardMaterial({
            color: RED_RIM,
            roughness: 0.6,
        });
        const goldMat = new THREE.MeshStandardMaterial({
            color: GOLD,
            roughness: 0.26,
            metalness: 0.85,
        });

        const gift = new THREE.Group();
        const BODY_H = 1.4;

        // 몸통
        const body = new THREE.Mesh(
            new THREE.BoxGeometry(1.7, BODY_H, 1.7),
            paperWrap,
        );
        body.position.y = -BODY_H / 2;
        gift.add(body);

        // 뚜껑: 어두운 테두리 + 위판
        const lidGroup = new THREE.Group();

        const rimSlab = new THREE.Mesh(
            new THREE.BoxGeometry(1.94, 0.1, 1.94),
            rimMat,
        );
        rimSlab.position.y = 0.0;
        const slab = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.2, 1.88), lidMat);
        slab.position.y = 0.15;
        lidGroup.add(rimSlab, slab);

        // 리본: 넓고 평평한 금색 띠가 상자를 십자로 감는다
        const BAND = 0.38;
        const bandFront = new THREE.Mesh(
            new THREE.BoxGeometry(BAND, BODY_H + 0.02, 1.74),
            goldMat,
        );
        bandFront.position.y = -BODY_H / 2;
        const bandSide = new THREE.Mesh(
            new THREE.BoxGeometry(1.74, BODY_H + 0.02, BAND),
            goldMat,
        );
        bandSide.position.y = -BODY_H / 2;
        gift.add(bandFront, bandSide);

        const lidBandFront = new THREE.Mesh(
            new THREE.BoxGeometry(BAND, 0.26, 1.92),
            goldMat,
        );
        lidBandFront.position.y = 0.1;
        const lidBandSide = new THREE.Mesh(
            new THREE.BoxGeometry(1.92, 0.26, BAND),
            goldMat,
        );
        lidBandSide.position.y = 0.1;
        lidGroup.add(lidBandFront, lidBandSide);

        // 매듭: 좌우 큰 고리, 위 작은 고리 둘, 가운데 마디
        const bigLoop = new THREE.TorusGeometry(0.24, 0.07, 18, 40);
        const smallLoop = new THREE.TorusGeometry(0.13, 0.05, 14, 32);

        for (const side of [-1, 1]) {
            const outer = new THREE.Mesh(bigLoop, goldMat);
            outer.position.set(side * 0.23, 0.37, 0);
            outer.rotation.set(0, side * 0.35, side * 0.75);
            outer.scale.set(1.45, 1, 0.55);
            lidGroup.add(outer);

            const inner = new THREE.Mesh(smallLoop, goldMat);
            inner.position.set(side * 0.1, 0.47, 0);
            inner.rotation.set(0, side * 0.25, side * 0.35);
            inner.scale.set(1.2, 1, 0.6);
            lidGroup.add(inner);
        }

        // 늘어뜨린 두 갈래는 뚜껑 앞면으로 떨어진다
        for (const side of [-1, 1]) {
            const tail = new THREE.Mesh(
                new THREE.BoxGeometry(0.14, 0.46, 0.02),
                goldMat,
            );
            tail.position.set(side * 0.18, -0.02, 0.97);
            tail.rotation.set(-0.08, side * 0.12, side * 0.18);
            lidGroup.add(tail);
        }

        const knot = new THREE.Mesh(
            new THREE.SphereGeometry(0.11, 24, 18),
            goldMat,
        );
        knot.position.y = 0.33;
        lidGroup.add(knot);

        gift.add(lidGroup);
        gift.rotation.x = -0.06;
        scene.add(gift);

        // 눈: 천천히 내려오고 바닥에 닿으면 위로 돌아간다
        const SNOW = 120;
        const positions = new Float32Array(SNOW * 3);
        for (let i = 0; i < SNOW; i += 1) {
            positions[i * 3] = (Math.random() - 0.5) * 5.5;
            positions[i * 3 + 1] = Math.random() * 4 - 1.4;
            positions[i * 3 + 2] = (Math.random() - 0.5) * 2.6 - 0.5;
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
                size: 0.032,
                transparent: true,
                opacity: 0.8,
                depthWrite: false,
            }),
        );
        scene.add(snow);

        const resize = () => {
            const { clientWidth, clientHeight } = host;
            if (!clientWidth || !clientHeight) return;
            renderer.setSize(clientWidth, clientHeight);
            camera.aspect = clientWidth / clientHeight;
            camera.updateProjectionMatrix();
        };
        resize();

        const observer = new ResizeObserver(resize);
        observer.observe(host);

        const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const clock = new THREE.Clock();
        let frame = 0;

        const draw = () => {
            const elapsed = clock.getElapsedTime();

            gift.rotation.y = 0.5 + Math.sin(elapsed * 0.4) * 0.38;
            gift.position.y = Math.sin(elapsed * 0.8) * 0.05;
            lidGroup.position.y =
                Math.max(0, Math.sin(elapsed * 0.55)) * 0.035;

            const drops = snowGeometry.attributes.position as THREE.BufferAttribute;
            for (let i = 0; i < SNOW; i += 1) {
                drops.setY(i, drops.getY(i) - 0.004 - (i % 5) * 0.0006);
                if (drops.getY(i) < -1.6) drops.setY(i, 2.6);
            }
            drops.needsUpdate = true;

            if (!document.hidden) renderer.render(scene, camera);
            frame = requestAnimationFrame(draw);
        };

        if (still) {
            gift.rotation.y = 0.5;
            renderer.render(scene, camera);
        } else {
            frame = requestAnimationFrame(draw);
        }

        return () => {
            cancelAnimationFrame(frame);
            observer.disconnect();
            pmrem.dispose();
            scene.traverse((object) => {
                const mesh = object as THREE.Mesh;
                mesh.geometry?.dispose();
                const material = mesh.material;
                if (Array.isArray(material)) material.forEach((m) => m.dispose());
                else material?.dispose();
            });
            renderer.dispose();
            renderer.domElement.remove();
        };
    }, []);

    return (
        <div
            ref={hostRef}
            className="h-full w-full overflow-hidden [&>canvas]:h-full [&>canvas]:w-full"
            aria-hidden
        />
    );
}
