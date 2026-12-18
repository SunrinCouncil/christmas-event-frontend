"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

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
        const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
        camera.position.set(0, 1.05, 5.4);
        camera.lookAt(0, -0.08, 0);

        scene.add(new THREE.HemisphereLight(0xffffff, 0xdce6f5, 0.9));

        const key = new THREE.DirectionalLight(0xffffff, 1.9);
        key.position.set(3, 4.5, 5);
        scene.add(key);

        const rim = new THREE.DirectionalLight(0x90c2ff, 0.7);
        rim.position.set(-4, 1.5, -3.5);
        scene.add(rim);

        const paper = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            roughness: 0.6,
        });
        const box = new THREE.MeshStandardMaterial({
            color: 0x1b64da,
            roughness: 0.32,
            metalness: 0.04,
        });
        const gold = new THREE.MeshStandardMaterial({
            color: 0xffc342,
            roughness: 0.42,
        });
        const lidBox = new THREE.MeshStandardMaterial({
            color: 0x2272eb,
            roughness: 0.3,
            metalness: 0.04,
        });

        const gift = new THREE.Group();

        const body = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.15, 1.7), box);
        body.position.y = -0.62;
        gift.add(body);

        // 상자 둘레를 감는 세로 리본
        const ribbon = new THREE.Mesh(
            new THREE.BoxGeometry(0.26, 1.2, 1.74),
            paper,
        );
        ribbon.position.y = -0.62;
        gift.add(ribbon);

        // 뚜껑과 매듭은 같이 숨 쉰다
        const lidGroup = new THREE.Group();
        lidGroup.position.y = -0.02;

        const slab = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.3, 1.9), lidBox);
        lidGroup.add(slab);

        const lidRibbon = new THREE.Mesh(
            new THREE.BoxGeometry(0.26, 0.34, 1.94),
            paper,
        );
        lidGroup.add(lidRibbon);

        const bowGeometry = new THREE.TorusGeometry(0.17, 0.05, 12, 32);
        for (const side of [-1, 1]) {
            const bow = new THREE.Mesh(bowGeometry, gold);
            bow.position.set(side * 0.19, 0.3, 0);
            bow.rotation.set(0.12, side * 0.5, side * 0.85);
            lidGroup.add(bow);
        }

        const knot = new THREE.Mesh(new THREE.SphereGeometry(0.085, 20, 16), gold);
        knot.position.y = 0.3;
        lidGroup.add(knot);

        gift.add(lidGroup);
        gift.rotation.x = -0.12;
        scene.add(gift);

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
        let frame = 0;

        const draw = (time: number) => {
            const t = time / 1000;
            gift.rotation.y = 0.6 + Math.sin(t * 0.45) * 0.42;
            gift.position.y = Math.sin(t * 0.8) * 0.06;
            lidGroup.position.y =
                -0.02 + Math.max(0, Math.sin(t * 0.55)) * 0.05;

            if (!document.hidden) renderer.render(scene, camera);
            frame = requestAnimationFrame(draw);
        };

        if (still) {
            gift.rotation.y = 0.55;
            renderer.render(scene, camera);
        } else {
            frame = requestAnimationFrame(draw);
        }

        return () => {
            cancelAnimationFrame(frame);
            observer.disconnect();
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
