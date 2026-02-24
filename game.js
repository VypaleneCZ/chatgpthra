import * as THREE from "https://unpkg.com/three@0.166.1/build/three.module.js";

const ROUND_SECONDS = 300;
const WAVES = [75, 150, 225, 300];
const WAVE_ZONE_RADIUS = [120, 92, 66, 42, 24];
const WAVE_EVENT_POOL = [
  "Magnetická bouře zvyšuje tlak mimo zónu.",
  "Noční mlha snižuje viditelnost NPC.",
  "Rychlá vlna: NPC získávají krátký speed boost.",
  "Supply drop ping: zvýšená šance na loot.",
  "Razor wind: melee útoky dávají bonus damage.",
];

const hud = {
  timer: document.getElementById("roundTimer"),
  wave: document.getElementById("waveLabel"),
  zone: document.getElementById("zoneLabel"),
  hp: document.getElementById("hpLabel"),
  weapon: document.getElementById("weaponLabel"),
  skill: document.getElementById("skillLabel"),
  score: document.getElementById("scoreLabel"),
  alive: document.getElementById("aliveLabel"),
  event: document.getElementById("eventLabel"),
};

const overlay = document.getElementById("overlay");
const startBtn = document.getElementById("startBtn");

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x081223);
scene.fog = new THREE.FogExp2(0x081223, 0.0052);

const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 700);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
document.body.appendChild(renderer.domElement);

const hemi = new THREE.HemisphereLight(0x91b9ff, 0x111c20, 1.15);
scene.add(hemi);
const dir = new THREE.DirectionalLight(0xffffff, 1.12);
dir.position.set(18, 44, -8);
dir.castShadow = true;
dir.shadow.mapSize.set(2048, 2048);
scene.add(dir);

const moon = new THREE.Mesh(
  new THREE.SphereGeometry(6, 24, 24),
  new THREE.MeshBasicMaterial({ color: 0xd8e8ff }),
);
moon.position.set(-120, 86, -180);
scene.add(moon);

const zonePulse = new THREE.Mesh(
  new THREE.RingGeometry(0.92, 1.0, 96),
  new THREE.MeshBasicMaterial({ color: 0x59c2ff, transparent: true, opacity: 0.8, side: THREE.DoubleSide }),
);
zonePulse.rotation.x = -Math.PI / 2;
scene.add(zonePulse);

const ground = new THREE.Mesh(
  new THREE.CircleGeometry(260, 160),
  new THREE.MeshStandardMaterial({ color: 0x173124, roughness: 0.95, metalness: 0.05 }),
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const worldGroup = new THREE.Group();
scene.add(worldGroup);
for (let i = 0; i < 36; i++) {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.5, 4, 8),
    new THREE.MeshStandardMaterial({ color: 0x5a3b25, roughness: 0.85 }),
  );
  trunk.position.y = 2;
  const crown = new THREE.Mesh(
    new THREE.ConeGeometry(1.8 + Math.random() * 1.2, 3.8, 8),
    new THREE.MeshStandardMaterial({ color: 0x244d35, roughness: 0.9 }),
  );
  crown.position.y = 5.2;
  tree.add(trunk, crown);
  const a = Math.random() * Math.PI * 2;
  const r = 28 + Math.random() * 185;
  tree.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
  worldGroup.add(tree);
}
for (let i = 0; i < 70; i++) {
  const rock = new THREE.Mesh(
    new THREE.DodecahedronGeometry(Math.random() * 1.6 + 0.9),
    new THREE.MeshStandardMaterial({ color: 0x3a4e46, roughness: 0.95 }),
  );
  const a = Math.random() * Math.PI * 2;
  const r = Math.random() * 195;
  rock.position.set(Math.cos(a) * r, Math.random() * 1.2 + 0.4, Math.sin(a) * r);
  rock.rotation.set(Math.random(), Math.random(), Math.random());
  worldGroup.add(rock);
}

const player = {
  body: new THREE.Mesh(
    new THREE.CapsuleGeometry(0.58, 1.45, 4, 10),
    new THREE.MeshStandardMaterial({ color: 0x76d1ff, emissive: 0x0b2133, emissiveIntensity: 0.4 }),
  ),
  velocity: new THREE.Vector3(),
  yaw: 0,
  pitch: 0,
  hp: 100,
  weapon: "Nůž (základ)",
  weaponDamage: 18,
  speed: 9,
  meleeRange: 2.8,
  fireRate: 0.24,
  attackCooldown: 0,
  score: 0,
};
player.body.position.set(0, 1.2, 0);
player.body.castShadow = true;
scene.add(player.body);

const bots = [];
function createBot(index) {
  const body = new THREE.Mesh(
    new THREE.SphereGeometry(0.84, 16, 16),
    new THREE.MeshStandardMaterial({ color: 0xff7f8d, emissive: 0x2a0f14, emissiveIntensity: 0.25 }),
  );
  const angle = (index / 14) * Math.PI * 2;
  body.position.set(Math.cos(angle) * 42, 0.84, Math.sin(angle) * 42);
  body.castShadow = true;
  body.userData = {
    hp: 55,
    speed: 3.5 + Math.random() * 1.5,
    attackCooldown: 0,
    state: "hunt",
    strafeBias: Math.random() < 0.5 ? -1 : 1,
    retargetIn: 0,
  };
  scene.add(body);
  bots.push(body);
}
for (let i = 0; i < 14; i++) createBot(i);

const lootItems = [];
function spawnLoot(name, color, damage, count = 6, ranged = false) {
  for (let i = 0; i < count; i++) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.65, 0.65),
      new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.22 }),
    );
    const a = Math.random() * Math.PI * 2;
    const r = 10 + Math.random() * 110;
    mesh.position.set(Math.cos(a) * r, 0.42, Math.sin(a) * r);
    mesh.userData = { weapon: name, damage, ranged, taken: false, baseY: 0.42, bobPhase: Math.random() * Math.PI * 2 };
    scene.add(mesh);
    lootItems.push(mesh);
  }
}
spawnLoot("Macheta", 0x6affbb, 25, 8);
spawnLoot("Kopí", 0x9eefff, 30, 5);
spawnLoot("Sekera", 0xd8a0ff, 34, 4);
spawnLoot("Karabina", 0x6da3ff, 28, 2, true);

let legendaryDrop = null;
let airdropScheduled = false;

const zoneVisual = {
  pulseTimer: 0,
  hurtFlash: 0,
};

const state = {
  started: false,
  remaining: ROUND_SECONDS,
  wave: 1,
  zoneRadius: WAVE_ZONE_RADIUS[0],
  previousZoneRadius: WAVE_ZONE_RADIUS[0],
  nextWaveIndex: 0,
  zoneDamageMultiplier: 1,
  keys: {},
  mouseDown: false,
  skillCooldown: 0,
  touchMove: { x: 0, y: 0 },
  touchLook: { x: 0, y: 0 },
  activeWaveEvent: "",
};

function setEvent(text) {
  hud.event.textContent = text;
}

function aliveCount() {
  return bots.filter((b) => b.userData.hp > 0).length + (player.hp > 0 ? 1 : 0);
}

function updateHUD() {
  const mm = String(Math.floor(state.remaining / 60)).padStart(2, "0");
  const ss = String(Math.floor(state.remaining % 60)).padStart(2, "0");
  hud.timer.textContent = `${mm}:${ss}`;
  hud.wave.textContent = `${state.wave}/4`;
  hud.zone.textContent = `${state.zoneRadius.toFixed(0)}m`;
  hud.hp.textContent = Math.max(0, Math.floor(player.hp));
  hud.weapon.textContent = player.weapon;
  hud.skill.textContent = state.skillCooldown > 0 ? `${state.skillCooldown.toFixed(1)}s` : "Připraven";
  hud.score.textContent = Math.floor(player.score);
  hud.alive.textContent = aliveCount();
}

function forwardVector() {
  return new THREE.Vector3(Math.sin(player.yaw), 0, Math.cos(player.yaw) * -1).normalize();
}

function rightVector() {
  return new THREE.Vector3(forwardVector().z, 0, -forwardVector().x);
}

function onBotKilled(bot) {
  bot.visible = false;
  player.score += 100 + state.wave * 15;
  if (Math.random() < 0.23) {
    const drop = new THREE.Mesh(
      new THREE.TetrahedronGeometry(0.45),
      new THREE.MeshStandardMaterial({ color: 0xffbf66, emissive: 0x6a2f00, emissiveIntensity: 0.35 }),
    );
    drop.position.copy(bot.position).setY(0.45);
    drop.userData = { weapon: "Tesák", damage: 38, ranged: false, taken: false, baseY: 0.45, bobPhase: Math.random() };
    scene.add(drop);
    lootItems.push(drop);
  }
}

function damageBotsInRange(range, dmg) {
  bots.forEach((b) => {
    if (b.userData.hp <= 0) return;
    if (b.position.distanceTo(player.body.position) < range) {
      b.userData.hp -= dmg;
      b.material.color.setHex(0xffe9ed);
      setTimeout(() => b.material.color.setHex(0xff7f8d), 120);
      if (b.userData.hp <= 0) onBotKilled(b);
    }
  });
}

function triggerSkill(index) {
  if (state.skillCooldown > 0 || !state.started) return;
  const skills = {
    1: {
      name: "Dash",
      cooldown: 5,
      fn: () => {
        player.velocity.add(forwardVector().multiplyScalar(13));
      },
    },
    2: {
      name: "Heal",
      cooldown: 10,
      fn: () => {
        player.hp = Math.min(100, player.hp + 26);
      },
    },
    3: {
      name: "Shockwave",
      cooldown: 8,
      fn: () => damageBotsInRange(9, 28),
    },
    4: {
      name: "Focus",
      cooldown: 7,
      fn: () => {
        player.weaponDamage += 8;
        player.fireRate = Math.max(0.12, player.fireRate - 0.06);
        setTimeout(() => {
          player.weaponDamage -= 8;
          player.fireRate = Math.min(0.24, player.fireRate + 0.06);
        }, 2900);
      },
    },
  };
  const s = skills[index];
  if (!s) return;
  s.fn();
  state.skillCooldown = s.cooldown;
  setEvent(`Skill ${index}: ${s.name}`);
}

function shootNearestBot() {
  let target = null;
  let best = Infinity;
  const fwd = forwardVector();
  bots.forEach((b) => {
    if (b.userData.hp <= 0) return;
    const toBot = new THREE.Vector3().subVectors(b.position, player.body.position);
    const dist = toBot.length();
    if (dist > 40) return;
    const align = toBot.normalize().dot(fwd);
    if (align < 0.72) return;
    if (dist < best) {
      best = dist;
      target = b;
    }
  });

  if (target) {
    target.userData.hp -= player.weaponDamage;
    target.material.color.setHex(0xfff4be);
    setTimeout(() => target.material.color.setHex(0xff7f8d), 80);
    if (target.userData.hp <= 0) onBotKilled(target);
    setEvent("Zásah z palné zbraně!");
  } else {
    setEvent("Výstřel minul cíl.");
  }
}

function playerAttack() {
  if (player.attackCooldown > 0) return;
  player.attackCooldown = player.fireRate;

  const isRanged = player.weapon.includes("Karabina") || player.weapon.includes("puška");
  if (isRanged) shootNearestBot();
  else damageBotsInRange(player.meleeRange, player.weaponDamage);

  if (legendaryDrop && player.body.position.distanceTo(legendaryDrop.position) < 4) {
    player.weapon = "Legendární puška (airdrop)";
    player.weaponDamage = 60;
    player.fireRate = 0.17;
    setEvent("Získal jsi legendární pušku z airdropu!");
    scene.remove(legendaryDrop);
    legendaryDrop = null;
  }
}

function applyWaveEvent() {
  const event = WAVE_EVENT_POOL[Math.floor(Math.random() * WAVE_EVENT_POOL.length)];
  state.activeWaveEvent = event;

  if (event.includes("bouře")) state.zoneDamageMultiplier = 1.45;
  else if (event.includes("Rychlá")) {
    bots.forEach((b) => {
      if (b.userData.hp > 0) b.userData.speed += 0.6;
    });
    setTimeout(() => {
      bots.forEach((b) => (b.userData.speed = Math.max(3.2, b.userData.speed - 0.6)));
    }, 11000);
  } else if (event.includes("Supply")) {
    spawnLoot("Dýka", 0x9cff8b, 26, 3);
  } else if (event.includes("Razor")) {
    player.weaponDamage += 4;
    setTimeout(() => (player.weaponDamage = Math.max(18, player.weaponDamage - 4)), 12000);
  } else {
    scene.fog.density = 0.0075;
    setTimeout(() => {
      scene.fog.density = 0.0052;
    }, 10000);
  }
}

function updateWaveAndZone(delta) {
  const elapsed = ROUND_SECONDS - state.remaining;
  if (state.nextWaveIndex < WAVES.length && elapsed >= WAVES[state.nextWaveIndex]) {
    state.wave = Math.min(4, state.wave + 1);
    state.previousZoneRadius = state.zoneRadius;
    state.zoneRadius = WAVE_ZONE_RADIUS[state.nextWaveIndex + 1];
    state.zoneDamageMultiplier = 1 + state.wave * 0.16;
    applyWaveEvent();
    setEvent(`Vlna ${state.wave}: ${state.activeWaveEvent}`);
    state.nextWaveIndex += 1;
  }

  zoneVisual.pulseTimer += delta;
  const pulse = 1 + Math.sin(zoneVisual.pulseTimer * 2.2) * 0.02;
  zonePulse.scale.set(state.zoneRadius * pulse, state.zoneRadius * pulse, state.zoneRadius * pulse);

  const dist = Math.sqrt(player.body.position.x ** 2 + player.body.position.z ** 2);
  const outBy = dist - state.zoneRadius;
  if (outBy > 0) {
    const zoneDamage = (7 + outBy * 0.22) * state.zoneDamageMultiplier;
    player.hp -= zoneDamage * delta;
    zoneVisual.hurtFlash = Math.min(1, zoneVisual.hurtFlash + delta * 2.4);
    if (Math.random() < 0.12) setEvent("Jsi mimo zónu! Vrátit se do arény!");
  } else {
    zoneVisual.hurtFlash = Math.max(0, zoneVisual.hurtFlash - delta * 1.2);
  }

  const skyTint = 0x081223 + Math.floor(0x000700 * zoneVisual.hurtFlash);
  scene.background.setHex(skyTint);

  if (!airdropScheduled && elapsed > 95 && Math.random() < 0.0025) {
    airdropScheduled = true;
    setEvent("Airdrop míří do arény! Legendární zbraň se objeví za 5 s.");
    setTimeout(() => {
      legendaryDrop = new THREE.Mesh(
        new THREE.IcosahedronGeometry(1.1, 0),
        new THREE.MeshStandardMaterial({ color: 0xffcc4d, emissive: 0x7f4800, emissiveIntensity: 0.56 }),
      );
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * Math.max(8, state.zoneRadius - 8);
      legendaryDrop.position.set(Math.cos(a) * r, 1.2, Math.sin(a) * r);
      scene.add(legendaryDrop);
      setEvent("Legendární airdrop dopadl! Běž pro něj.");
    }, 5000);
  }
}

function updateBots(delta) {
  bots.forEach((b) => {
    if (b.userData.hp <= 0) return;

    b.userData.attackCooldown = Math.max(0, b.userData.attackCooldown - delta);
    b.userData.retargetIn = Math.max(0, b.userData.retargetIn - delta);

    const toPlayer = new THREE.Vector3().subVectors(player.body.position, b.position);
    const dist = toPlayer.length();
    if (b.userData.retargetIn === 0 && Math.random() < 0.025) {
      b.userData.strafeBias = Math.random() < 0.5 ? -1 : 1;
      b.userData.retargetIn = 1.3;
    }

    if (dist > 1.9) {
      const dirToPlayer = toPlayer.normalize();
      const strafe = new THREE.Vector3(-dirToPlayer.z, 0, dirToPlayer.x).multiplyScalar(0.22 * b.userData.strafeBias);
      dirToPlayer.add(strafe).normalize();
      const speedBuff = 1 + state.wave * 0.1 + Math.max(0, (50 - b.userData.hp) / 250);
      b.position.addScaledVector(dirToPlayer, b.userData.speed * speedBuff * delta);
    } else if (b.userData.attackCooldown <= 0) {
      b.userData.attackCooldown = 0.6;
      player.hp -= (8 + state.wave * 2.2) * delta * 12;
      if (Math.random() < 0.3) setEvent("NPC tě zasáhl.");
    }

    const radial = Math.sqrt(b.position.x ** 2 + b.position.z ** 2);
    if (radial > state.zoneRadius + 14) {
      b.position.multiplyScalar(0.98);
      b.userData.hp -= 9 * delta;
      if (b.userData.hp <= 0) onBotKilled(b);
    }
  });
}

function collectLoot(delta) {
  lootItems.forEach((item) => {
    if (item.userData.taken) return;
    item.rotation.y += delta * 1.8;
    item.position.y = item.userData.baseY + Math.sin(performance.now() * 0.002 + item.userData.bobPhase) * 0.08;

    if (player.body.position.distanceTo(item.position) < 2.2) {
      item.userData.taken = true;
      player.weapon = item.userData.weapon;
      player.weaponDamage = item.userData.damage;
      player.fireRate = item.userData.ranged ? 0.2 : 0.24;
      setEvent(`Sebral jsi zbraň: ${player.weapon}`);
      item.visible = false;
    }
  });
}

function resetRound() {
  state.started = true;
  state.remaining = ROUND_SECONDS;
  state.wave = 1;
  state.zoneRadius = WAVE_ZONE_RADIUS[0];
  state.previousZoneRadius = WAVE_ZONE_RADIUS[0];
  state.nextWaveIndex = 0;
  state.skillCooldown = 0;
  state.zoneDamageMultiplier = 1;
  state.activeWaveEvent = "";

  player.hp = 100;
  player.score = 0;
  player.velocity.set(0, 0, 0);
  player.body.position.set(0, 1.2, 0);
  player.weapon = "Nůž (základ)";
  player.weaponDamage = 18;
  player.fireRate = 0.24;
  player.attackCooldown = 0;

  overlay.style.display = "none";
  renderer.domElement.requestPointerLock?.();
  setEvent("Kolo odstartovalo. Najdi lepší vybavení.");

  bots.forEach((b, i) => {
    const angle = (i / bots.length) * Math.PI * 2;
    b.position.set(Math.cos(angle) * 42, 0.84, Math.sin(angle) * 42);
    b.userData.hp = 55;
    b.userData.attackCooldown = 0;
    b.userData.speed = 3.5 + Math.random() * 1.5;
    b.visible = true;
  });

  lootItems.forEach((item, i) => {
    const a = (i / Math.max(1, lootItems.length)) * Math.PI * 2 + Math.random() * 0.35;
    const r = 10 + Math.random() * 110;
    item.userData.taken = false;
    item.position.set(Math.cos(a) * r, item.userData.baseY, Math.sin(a) * r);
    item.visible = true;
  });

  if (legendaryDrop) {
    scene.remove(legendaryDrop);
    legendaryDrop = null;
  }
  airdropScheduled = false;
}

const clock = new THREE.Clock();
let delta = 0;

function tick() {
  requestAnimationFrame(tick);
  delta = Math.min(0.04, clock.getDelta());

  if (!state.started) {
    renderer.render(scene, camera);
    return;
  }

  state.remaining = Math.max(0, state.remaining - delta);
  state.skillCooldown = Math.max(0, state.skillCooldown - delta);
  player.attackCooldown = Math.max(0, player.attackCooldown - delta);

  const moveDir = new THREE.Vector3();
  if (state.keys["KeyW"]) moveDir.add(forwardVector());
  if (state.keys["KeyS"]) moveDir.add(forwardVector().multiplyScalar(-1));
  if (state.keys["KeyA"]) moveDir.add(rightVector().multiplyScalar(-1));
  if (state.keys["KeyD"]) moveDir.add(rightVector());

  moveDir.x += state.touchMove.x;
  moveDir.z += state.touchMove.y;

  if (moveDir.lengthSq() > 0) {
    moveDir.normalize();
    player.body.position.addScaledVector(moveDir, player.speed * delta);
  }

  player.body.position.addScaledVector(player.velocity, delta);
  player.velocity.multiplyScalar(0.88);

  player.yaw -= state.touchLook.x * 0.04;
  player.pitch = THREE.MathUtils.clamp(player.pitch - state.touchLook.y * 0.03, -1.25, 1.25);
  state.touchLook.x *= 0.76;
  state.touchLook.y *= 0.76;

  if (state.mouseDown) playerAttack();

  updateBots(delta);
  collectLoot(delta);
  updateWaveAndZone(delta);

  if (aliveCount() <= 1 && player.hp > 0) {
    state.started = false;
    overlay.style.display = "grid";
    startBtn.textContent = "Victory Royale - restart";
    setEvent("Vyhrál jsi celé kolo!");
  } else if (state.remaining <= 0 || player.hp <= 0) {
    state.started = false;
    overlay.style.display = "grid";
    startBtn.textContent = player.hp <= 0 ? "Prohra - restart" : "Kolo skončilo - restart";
    setEvent(player.hp <= 0 ? "Byl jsi poražen." : "Čas vypršel.");
  }

  const camOffset = new THREE.Vector3(0, 4.3, 6.7)
    .applyAxisAngle(new THREE.Vector3(0, 1, 0), player.yaw)
    .add(player.body.position);
  camera.position.lerp(camOffset, 0.12);
  camera.lookAt(
    player.body.position.x,
    player.body.position.y + 1.2 + Math.sin(player.pitch),
    player.body.position.z,
  );

  updateHUD();
  renderer.render(scene, camera);
}

document.addEventListener("keydown", (e) => {
  state.keys[e.code] = true;
  if (["Digit1", "Digit2", "Digit3", "Digit4"].includes(e.code)) triggerSkill(Number(e.code.slice(-1)));
});
document.addEventListener("keyup", (e) => (state.keys[e.code] = false));

document.addEventListener("mousedown", () => (state.mouseDown = true));
document.addEventListener("mouseup", () => (state.mouseDown = false));
document.addEventListener("mousemove", (e) => {
  if (document.pointerLockElement !== renderer.domElement) return;
  player.yaw -= e.movementX * 0.0027;
  player.pitch = THREE.MathUtils.clamp(player.pitch - e.movementY * 0.0022, -1.25, 1.25);
});

startBtn.addEventListener("click", resetRound);

function setupTouchPad(pad, isLook) {
  let active = false;
  let prevX = 0;
  let prevY = 0;
  pad.addEventListener("pointerdown", (e) => {
    active = true;
    prevX = e.clientX;
    prevY = e.clientY;
    pad.setPointerCapture(e.pointerId);
  });
  pad.addEventListener("pointermove", (e) => {
    if (!active) return;
    const dx = (e.clientX - prevX) / 50;
    const dy = (e.clientY - prevY) / 50;
    prevX = e.clientX;
    prevY = e.clientY;
    if (isLook) {
      state.touchLook.x = THREE.MathUtils.clamp(dx, -1.2, 1.2);
      state.touchLook.y = THREE.MathUtils.clamp(dy, -1.2, 1.2);
    } else {
      state.touchMove.x = THREE.MathUtils.clamp(dx, -1, 1);
      state.touchMove.y = THREE.MathUtils.clamp(dy, -1, 1);
    }
  });
  pad.addEventListener("pointerup", () => {
    active = false;
    if (isLook) {
      state.touchLook.x = 0;
      state.touchLook.y = 0;
    } else {
      state.touchMove.x = 0;
      state.touchMove.y = 0;
    }
  });
}

setupTouchPad(document.getElementById("leftPad"), false);
setupTouchPad(document.getElementById("rightPad"), true);

Array.from(document.querySelectorAll("#buttons button[data-skill]")).forEach((button) => {
  button.addEventListener("click", () => triggerSkill(Number(button.dataset.skill)));
});
document.getElementById("attackBtn").addEventListener("pointerdown", () => (state.mouseDown = true));
document.getElementById("attackBtn").addEventListener("pointerup", () => (state.mouseDown = false));

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

updateHUD();
tick();
