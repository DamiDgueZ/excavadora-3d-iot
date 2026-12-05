import * as THREE from 'three';

export class ExcavatorModel {
    constructor() {
        this.root = new THREE.Group();
        this.chassis = new THREE.Group();
        this.turret = new THREE.Group();
        this.boom = new THREE.Group();
        this.bucket = new THREE.Group();
        this.wheels = [];
        this.headlightMat = null;
        this.headlightSpot = null;
        this.hornRing = null;

        this._build();
    }

    _build() {
        const yellowMat = new THREE.MeshStandardMaterial({ color: 0xf4b41a, roughness: 0.4, metalness: 0.2 });
        const darkMat = new THREE.MeshStandardMaterial({ color: 0x22272e, roughness: 0.7, metalness: 0.3 });
        const tireMat = new THREE.MeshStandardMaterial({ color: 0x16191d, roughness: 0.85, metalness: 0.1 });
        const steelMat = new THREE.MeshStandardMaterial({ color: 0x8b949e, roughness: 0.35, metalness: 0.7 });

        this.headlightMat = new THREE.MeshStandardMaterial({
            color: 0xfff3b0,
            emissive: 0xffd166,
            emissiveIntensity: 0.25,
            roughness: 0.2
        });

        // Base del chasis
        const baseMesh = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.5, 3.6), yellowMat);
        baseMesh.position.set(0, 0.9, 0);
        baseMesh.castShadow = true;
        this.chassis.add(baseMesh);

        // 4 ruedas
        const wheelGeo = new THREE.CylinderGeometry(0.65, 0.65, 0.45, 20);
        wheelGeo.rotateZ(Math.PI / 2);
        const wheelPositions = [
            [-1.2, 0.65, 1.25],
            [1.2, 0.65, 1.25],
            [-1.2, 0.65, -1.25],
            [1.2, 0.65, -1.25]
        ];
        for (const [x, y, z] of wheelPositions) {
            const wheel = new THREE.Mesh(wheelGeo, tireMat);
            wheel.position.set(x, y, z);
            wheel.castShadow = true;
            this.chassis.add(wheel);
            this.wheels.push(wheel);
        }

        // Torreta / cabina giratoria
        this.turret.position.set(0, 1.15, -0.2);

        const bodyMesh = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.8, 1.9), yellowMat);
        bodyMesh.position.set(0, 0.4, 0);
        bodyMesh.castShadow = true;
        this.turret.add(bodyMesh);

        const cabMesh = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.95, 1.3), darkMat);
        cabMesh.position.set(-0.15, 1.25, 0.1);
        cabMesh.castShadow = true;
        this.turret.add(cabMesh);

        // Faros delanteros (en dirección +Z)
        for (const x of [-0.65, 0.65]) {
            const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.12), this.headlightMat);
            lamp.position.set(x, 0.55, 0.98);
            this.turret.add(lamp);
        }

        this.headlightSpot = new THREE.SpotLight(0xfff1a8, 0.8, 16, Math.PI / 5, 0.5);
        this.headlightSpot.position.set(0, 0.7, 1.0);
        this.headlightSpot.target.position.set(0, 0, 7);
        this.turret.add(this.headlightSpot);
        this.turret.add(this.headlightSpot.target);

        // Anillo visual para el comando SONIDO (8)
        const hornGeo = new THREE.RingGeometry(0.45, 0.62, 24);
        const hornMat = new THREE.MeshBasicMaterial({ color: 0x58a6ff, side: THREE.DoubleSide, transparent: true, opacity: 0 });
        this.hornRing = new THREE.Mesh(hornGeo, hornMat);
        this.hornRing.position.set(0, 2.4, 0.2);
        this.hornRing.rotation.x = -Math.PI / 2;
        this.turret.add(this.hornRing);

        // Brazo y garra/cuchara articulada
        this.boom.position.set(0.35, 0.75, 0.85);
        this.boom.rotation.x = 0.35;

        const armMesh = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 2.1), steelMat);
        armMesh.position.set(0, 0.45, 0.95);
        armMesh.rotation.x = -0.45;
        armMesh.castShadow = true;
        this.boom.add(armMesh);

        this.bucket.position.set(0, 0.85, 1.85);
        const bucketBack = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.65, 0.18), yellowMat);
        bucketBack.position.set(0, -0.2, 0.1);
        bucketBack.castShadow = true;
        this.bucket.add(bucketBack);

        const bucketBottom = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.16, 0.7), yellowMat);
        bucketBottom.position.set(0, -0.5, -0.2);
        bucketBottom.castShadow = true;
        this.bucket.add(bucketBottom);

        this.boom.add(this.bucket);
        this.turret.add(this.boom);
        this.chassis.add(this.turret);
        this.root.add(this.chassis);
    }

    setLights(enabled) {
        this.headlightMat.emissiveIntensity = enabled ? 2.4 : 0.25;
        this.headlightSpot.intensity = enabled ? 6.0 : 0.8;
    }

    triggerHorn() {
        if (this.hornRing) {
            this.hornRing.scale.set(0.6, 0.6, 1);
            this.hornRing.material.opacity = 0.9;
        }
    }

    update(dt, activeCommand, lightOn) {
        this.setLights(lightOn);

        if (this.hornRing && this.hornRing.material.opacity > 0.01) {
            this.hornRing.scale.addScalar(dt * 3.5);
            this.hornRing.material.opacity = Math.max(0, this.hornRing.material.opacity - dt * 1.8);
        }

        const moveSpeed = 3.2;
        const turnSpeed = 1.4;
        const wheelSpin = 4.2;

        switch (activeCommand) {
            case 2: // ADELANTE
                this.root.translateZ(moveSpeed * dt);
                this.wheels.forEach((w) => { w.rotation.x += wheelSpin * dt; });
                break;
            case 1: // ATRAS
                this.root.translateZ(-moveSpeed * dt);
                this.wheels.forEach((w) => { w.rotation.x -= wheelSpin * dt; });
                break;
            case 3: // GIRO_IZQUIERDA
                this.root.rotation.y += turnSpeed * dt;
                this.root.translateZ(moveSpeed * 0.65 * dt);
                this.wheels.forEach((w) => { w.rotation.x += wheelSpin * 0.65 * dt; });
                break;
            case 4: // GIRO_DERECHA
                this.root.rotation.y -= turnSpeed * dt;
                this.root.translateZ(moveSpeed * 0.65 * dt);
                this.wheels.forEach((w) => { w.rotation.x += wheelSpin * 0.65 * dt; });
                break;
            case 12: // IZQUIERDA (rotación sobre eje / torreta)
                this.root.rotation.y += turnSpeed * 1.15 * dt;
                this.turret.rotation.y = THREE.MathUtils.lerp(this.turret.rotation.y, 0.35, dt * 6);
                break;
            case 11: // DERECHA (rotación sobre eje / torreta)
                this.root.rotation.y -= turnSpeed * 1.15 * dt;
                this.turret.rotation.y = THREE.MathUtils.lerp(this.turret.rotation.y, -0.35, dt * 6);
                break;
            case 9: // GARRA_ARRIBA
                this.boom.rotation.x = THREE.MathUtils.clamp(this.boom.rotation.x - 0.85 * dt, -0.45, 0.85);
                this.bucket.rotation.x = THREE.MathUtils.clamp(this.bucket.rotation.x + 0.7 * dt, -0.5, 0.6);
                break;
            case 10: // GARRA_ABAJO
                this.boom.rotation.x = THREE.MathUtils.clamp(this.boom.rotation.x + 0.85 * dt, -0.45, 0.85);
                this.bucket.rotation.x = THREE.MathUtils.clamp(this.bucket.rotation.x - 0.7 * dt, -0.5, 0.6);
                break;
            default:
                this.turret.rotation.y = THREE.MathUtils.lerp(this.turret.rotation.y, 0, dt * 5);
                break;
        }
    }
}