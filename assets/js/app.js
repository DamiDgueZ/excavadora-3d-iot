import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CONFIG } from './config.js';
import { WsClient } from './ws-client.js';
import { ExcavatorModel } from './excavator-model.js';

const container = document.getElementById('scene-container');
const badgeWs = document.getElementById('badge-ws');
const badgeCmd = document.getElementById('badge-cmd');
const logPanel = document.getElementById('log-panel');
const logList = document.getElementById('log-list');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0d1117);
scene.fog = new THREE.Fog(0x0d1117, 18, 55);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 120);
const defaultCamPos = new THREE.Vector3(6.5, 4.8, 7.5);
camera.position.copy(defaultCamPos);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
container.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.target.set(0, 1.2, 0);

// Iluminación y piso
scene.add(new THREE.AmbientLight(0xffffff, 0.75));
const dirLight = new THREE.DirectionalLight(0xffffff, 1.3);
dirLight.position.set(8, 14, 10);
dirLight.castShadow = true;
scene.add(dirLight);

const grid = new THREE.GridHelper(40, 40, 0x30363d, 0x21262d);
scene.add(grid);

const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 60),
    new THREE.MeshStandardMaterial({ color: 0x12161c, roughness: 0.9 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const excavator = new ExcavatorModel();
scene.add(excavator.root);

let activeCommand = 13;
let lightOn = false;

function pushLog(text) {
    const item = document.createElement('li');
    const hora = new Date().toLocaleTimeString('es-MX', { hour12: false });
    item.textContent = `[${hora}] ${text}`;
    logList.prepend(item);
    while (logList.children.length > 40) {
        logList.removeChild(logList.lastChild);
    }
}

function applyCommand(code, source = 'WSS') {
    const name = CONFIG.COMMANDS[code] || `CMD_${code}`;
    badgeCmd.textContent = `CMD: ${code} (${name})`;

    if (code === 7) {
        lightOn = !lightOn;
        pushLog(`${source} -> ${name} (${lightOn ? 'ON' : 'OFF'})`);
        return;
    }

    if (code === 8) {
        excavator.triggerHorn();
        pushLog(`${source} -> ${name}`);
        return;
    }

    if (code === 13 || code === 5 || code === 6) {
        activeCommand = 13;
        pushLog(`${source} -> DETENER (13)`);
        return;
    }

    activeCommand = code;
    pushLog(`${source} -> ${name} (${code})`);
}

const wsClient = new WsClient(CONFIG.WS_BASE_URL);

wsClient.onStatusChange = (status) => {
    badgeWs.classList.remove('badge-on', 'badge-reconnecting', 'badge-off');
    if (status === 'conectado') {
        badgeWs.textContent = `WSS: Conectado (#${CONFIG.DEFAULT_VEHICLE_ID})`;
        badgeWs.classList.add('badge-on');
        pushLog(`Conectado a ${CONFIG.WS_BASE_URL}/ws/vehiculos/${CONFIG.DEFAULT_VEHICLE_ID}`);
    } else if (status === 'reconectando') {
        badgeWs.textContent = 'WSS: Reconectando...';
        badgeWs.classList.add('badge-reconnecting');
    } else {
        badgeWs.textContent = 'WSS: Desconectado';
        badgeWs.classList.add('badge-off');
    }
};

wsClient.onCommand = (code, rawData) => {
    applyCommand(code, `WSS (${JSON.stringify(rawData)})`);
};

document.querySelectorAll('[data-cmd]').forEach((btn) => {
    btn.addEventListener('click', () => {
        const code = Number(btn.dataset.cmd);
        applyCommand(code, 'UI');
        wsClient.sendTestCommand(code);
    });
});

document.getElementById('btn-reset-cam').addEventListener('click', () => {
    camera.position.copy(defaultCamPos);
    controls.target.copy(excavator.root.position).add(new THREE.Vector3(0, 1.2, 0));
    controls.update();
});

document.getElementById('btn-toggle-log').addEventListener('click', () => {
    logPanel.classList.toggle('hidden');
});

document.getElementById('btn-clear-log').addEventListener('click', () => {
    logList.innerHTML = '';
});

window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();

function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    excavator.update(dt, activeCommand, lightOn);
    controls.update();
    renderer.render(scene, camera);
}

wsClient.connect(CONFIG.DEFAULT_VEHICLE_ID);
animate();