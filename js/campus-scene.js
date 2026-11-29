import { campusDestinations } from "./campus-config.js";

const canvas = document.querySelector("#campus-canvas");
const campus = document.querySelector(".campus-experience");
const fallback = document.querySelector(".campus-fallback");
if (!canvas || !campus) throw new Error("Campus scene elements are missing.");

try {
  const THREE = await import("https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#b9d8ef");
  scene.fog = new THREE.Fog("#b9d8ef", 34, 82);
  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 110);
  const clock = new THREE.Clock();
  const keys = new Set();
  const buildings = [];
  let activeDestination = null;
  let frame = 0;
  let active = true;
  let speed = 0;
  let heading = Math.PI;
  let cameraYaw = Math.PI;
  let cameraDistance = 9;
  let isCameraDragging = false;
  let lastCameraX = 0;
  let lastCameraY = 0;

  scene.add(new THREE.HemisphereLight("#dff3ff", "#71875a", 2.6));
  const sun = new THREE.DirectionalLight("#fff3d5", 3.4);
  sun.position.set(-24, 38, 18);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -42;
  sun.shadow.camera.right = 42;
  sun.shadow.camera.top = 42;
  sun.shadow.camera.bottom = -42;
  scene.add(sun);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(96, 96),
    new THREE.MeshStandardMaterial({ color: 0x86a96f, roughness: 0.88 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const pathMaterial = new THREE.MeshStandardMaterial({ color: 0xe8e4d8, roughness: 0.75 });
  const roadMaterial = new THREE.MeshStandardMaterial({ color: 0xbac3c7, roughness: 0.82 });
  function addFlat(width, depth, z, x = 0, material = pathMaterial) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.012, z);
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
  addFlat(9, 82, -2, 0);
  addFlat(64, 6, 9, 0);
  addFlat(64, 6, -23, 0);
  addFlat(58, 10, -35, 0, roadMaterial);

  const glass = new THREE.MeshStandardMaterial({ color: 0x75a8c7, roughness: 0.12, metalness: 0.28, transparent: true, opacity: 0.78 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x4b6174, roughness: 0.38, metalness: 0.48 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf4f4ef, roughness: 0.58 });
  const green = new THREE.MeshStandardMaterial({ color: 0x4f7d58, roughness: 0.82 });

  function box(parent, size, position, material) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
    mesh.position.set(...position);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  function makeBuilding(destination, index) {
    const group = new THREE.Group();
    group.position.set(...destination.position);
    scene.add(group);

    const [width, height, depth] = destination.size;
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(width, height, depth),
      new THREE.MeshStandardMaterial({ color: destination.color, roughness: 0.5, metalness: 0.08 })
    );
    body.position.y = height / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    box(group, [width + 0.35, 0.28, depth + 0.35], [0, height + 0.14, 0], trim);
    box(group, [width * 0.58, 0.18, 0.08], [0, 2.05, depth / 2 + 0.045], white);

    for (let row = 0; row < Math.max(2, Math.floor(height / 2)); row += 1) {
      for (let column = 0; column < 3; column += 1) {
        box(group, [width * 0.22, 1.12, 0.08], [-width * 0.31 + column * width * 0.31, 3.05 + row * 1.75, depth / 2 + 0.05], glass);
      }
    }

    box(group, [2.4, 3.2, 0.12], [0, 1.6, depth / 2 + 0.09], trim);
    box(group, [1.9, 2.7, 0.14], [0, 1.42, depth / 2 + 0.14], glass);

    const signCanvas = document.createElement("canvas");
    signCanvas.width = 1024;
    signCanvas.height = 180;
    const context = signCanvas.getContext("2d");
    context.fillStyle = "#f7f8f5";
    context.fillRect(0, 0, signCanvas.width, signCanvas.height);
    context.fillStyle = "#283649";
    context.font = "700 42px Segoe UI";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(destination.short.toUpperCase(), 512, 90);
    const texture = new THREE.CanvasTexture(signCanvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(Math.min(width - 1, 7), 1.22),
      new THREE.MeshBasicMaterial({ map: texture, transparent: true })
    );
    sign.position.set(0, height - 1.0, depth / 2 + 0.12);
    group.add(sign);

    const bounds = {
      minX: destination.position[0] - width / 2 - 1,
      maxX: destination.position[0] + width / 2 + 1,
      minZ: destination.position[2] - depth / 2 - 1,
      maxZ: destination.position[2] + depth / 2 + 1
    };
    buildings.push({ destination, group, body, bounds, index });
  }

  campusDestinations.forEach(makeBuilding);

  function addTree(x, z, scale = 1) {
    const tree = new THREE.Group();
    tree.position.set(x, 0, z);
    tree.scale.setScalar(scale);
    scene.add(tree);
    box(tree, [0.38, 2.4, 0.38], [0, 1.2, 0], new THREE.MeshStandardMaterial({ color: 0x7d6045, roughness: 0.9 }));
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(1.25, 2), green);
    crown.position.y = 3.0;
    crown.castShadow = true;
    tree.add(crown);
  }
  for (const [x, z] of [[-30,-18],[30,-18],[-30,18],[30,18],[-8,18],[8,18],[-30,-31],[30,-31],[-12,-35],[12,-35]]) addTree(x, z, 0.9);

  const fountain = new THREE.Mesh(
    new THREE.CylinderGeometry(3.6, 4.1, 0.55, 32),
    new THREE.MeshStandardMaterial({ color: 0xd6d7d1, roughness: 0.48, metalness: 0.16 })
  );
  fountain.position.set(0, 0.28, 18);
  fountain.receiveShadow = true;
  scene.add(fountain);
  const water = new THREE.Mesh(
    new THREE.CylinderGeometry(3.25, 3.25, 0.08, 32),
    new THREE.MeshPhysicalMaterial({ color: 0x63b4cf, roughness: 0.12, transmission: 0.25, transparent: true, opacity: 0.78 })
  );
  water.position.set(0, 0.58, 18);
  scene.add(water);

  const player = new THREE.Group();
  player.position.set(0, 0, 31);
  scene.add(player);
  camera.position.set(0, 9.4, 22);
  camera.lookAt(0, 2.2, 31);
  const playerMaterial = new THREE.MeshStandardMaterial({ color: 0x4e6e9c, roughness: 0.78 });
  const skin = new THREE.MeshStandardMaterial({ color: 0x9b684e, roughness: 0.86 });
  box(player, [0.72, 1.35, 0.48], [0, 1.65, 0], playerMaterial);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 12), skin);
  head.position.set(0, 2.62, 0);
  head.castShadow = true;
  player.add(head);
  box(player, [0.22, 0.95, 0.22], [-0.38, 0.78, 0], playerMaterial);
  box(player, [0.22, 0.95, 0.22], [0.38, 0.78, 0], playerMaterial);

  const destinationList = document.querySelector(".campus-destinations");
  campusDestinations.forEach((destination) => {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.destination = destination.id;
    button.innerHTML = `<span>${String(campusDestinations.indexOf(destination) + 1).padStart(2, "0")}</span><strong>${destination.short}</strong>`;
    button.addEventListener("click", () => teleportTo(destination));
    destinationList?.append(button);
  });

  const mapToggle = document.querySelector(".campus-map-toggle");
  const map = document.querySelector(".campus-map");
  mapToggle?.addEventListener("click", () => {
    const open = mapToggle.getAttribute("aria-expanded") !== "true";
    mapToggle.setAttribute("aria-expanded", String(open));
    map?.classList.toggle("is-open", open);
  });

  const interactionKicker = document.querySelector("#campus-interaction-kicker");
  const interactionName = document.querySelector("#campus-interaction-name");
  const interactionCopy = document.querySelector("#campus-interaction-copy");
  const enterButton = document.querySelector("#campus-enter");
  enterButton?.addEventListener("click", () => {
    if (!activeDestination) return;
    document.querySelector(activeDestination.target)?.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  function updateInteraction(destination) {
    activeDestination = destination;
    if (!destination) {
      interactionKicker.textContent = "CAMPUS";
      interactionName.textContent = "Choose a destination";
      interactionCopy.textContent = "Use WASD or the campus controls.";
      enterButton.disabled = true;
      return;
    }
    interactionKicker.textContent = `LOCATION ${String(destination.id === "entrance" ? 1 : campusDestinations.indexOf(destination) + 1).padStart(2, "0")}`;
    interactionName.textContent = destination.name;
    interactionCopy.textContent = destination.description;
    enterButton.disabled = false;
  }
  updateInteraction(null);

  function teleportTo(destination) {
    player.position.set(destination.position[0], 0, destination.position[2] + destination.size[2] / 2 + 4);
    heading = destination.position[2] > player.position.z ? 0 : Math.PI;
    cameraYaw = heading;
    updateInteraction(destination);
    map?.classList.remove("is-open");
    mapToggle?.setAttribute("aria-expanded", "false");
  }

  function collides(position) {
    if (Math.abs(position.x) > 43 || position.z > 40 || position.z < -40) return true;
    return buildings.some(({ bounds }) =>
      position.x > bounds.minX && position.x < bounds.maxX &&
      position.z > bounds.minZ && position.z < bounds.maxZ
    );
  }

  const movementKeys = new Set(["w","a","s","d","arrowup","arrowdown","arrowleft","arrowright","shift"]);
  window.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    if (key === "escape") {
      map?.classList.remove("is-open");
      mapToggle?.setAttribute("aria-expanded", "false");
    }
    if (movementKeys.has(key)) {
      event.preventDefault();
      keys.add(key);
    }
    if (key === "e" && activeDestination) document.querySelector(activeDestination.target)?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  window.addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));

  document.querySelectorAll("[data-campus-key]").forEach((button) => {
    const key = button.dataset.campusKey;
    button.addEventListener("pointerdown", (event) => { event.preventDefault(); keys.add(key); });
    button.addEventListener("pointerup", () => keys.delete(key));
    button.addEventListener("pointerleave", () => keys.delete(key));
    button.addEventListener("pointercancel", () => keys.delete(key));
  });

  canvas.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "touch" && event.isPrimary === false) return;
    isCameraDragging = true;
    lastCameraX = event.clientX;
    lastCameraY = event.clientY;
    canvas.classList.add("is-camera-dragging");
  });
  window.addEventListener("pointermove", (event) => {
    if (!isCameraDragging) return;
    const deltaX = event.clientX - lastCameraX;
    const deltaY = event.clientY - lastCameraY;
    cameraYaw -= deltaX * 0.006;
    lastCameraX = event.clientX;
    lastCameraY = event.clientY;
  }, { passive: true });
  window.addEventListener("pointerup", () => {
    isCameraDragging = false;
    canvas.classList.remove("is-camera-dragging");
  });
  canvas.addEventListener("wheel", (event) => {
    event.preventDefault();
    cameraDistance = THREE.MathUtils.clamp(cameraDistance + event.deltaY * 0.008, 6, 14);
  }, { passive: false });

  function resize() {
    const bounds = campus.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    renderer.setSize(bounds.width, bounds.height, false);
    camera.aspect = bounds.width / bounds.height;
    camera.updateProjectionMatrix();
  }

  function render() {
    frame = 0;
    if (!active || document.hidden) return;
    const elapsed = clock.getElapsedTime();
    const forward = keys.has("w") || keys.has("arrowup");
    const backward = keys.has("s") || keys.has("arrowdown");
    const left = keys.has("a") || keys.has("arrowleft");
    const right = keys.has("d") || keys.has("arrowright");
    const moving = forward || backward || left || right;
    const targetSpeed = moving ? (keys.has("shift") ? 11 : 6.5) : 0;
    speed += (targetSpeed - speed) * 0.12;

    if (moving) {
      const lateral = (right ? 1 : 0) - (left ? 1 : 0);
      const longitudinal = (forward ? 1 : 0) - (backward ? 1 : 0);
      const forwardAxis = new THREE.Vector3(-Math.sin(cameraYaw), 0, -Math.cos(cameraYaw));
      const rightAxis = new THREE.Vector3(-forwardAxis.z, 0, forwardAxis.x);
      const moveDirection = forwardAxis.multiplyScalar(longitudinal).add(rightAxis.multiplyScalar(lateral));
      if (moveDirection.lengthSq() > 0) moveDirection.normalize();
      const delta = Math.min(clock.getDelta(), 0.05);
      const next = player.position.clone();
      next.x += moveDirection.x * speed * delta;
      next.z += moveDirection.z * speed * delta;
      if (!collides(next)) player.position.copy(next);
      heading = Math.atan2(moveDirection.x, moveDirection.z);
      player.rotation.y = THREE.MathUtils.lerp(player.rotation.y, heading, 0.18);
    } else {
      clock.getDelta();
    }

    const nearest = buildings
      .map((building) => ({ building, distance: player.position.distanceTo(new THREE.Vector3(building.destination.position[0], 0, building.destination.position[2])) }))
      .sort((a, b) => a.distance - b.distance)[0];
    if (nearest && nearest.distance < 10) updateInteraction(nearest.building.destination);
    else updateInteraction(null);

    buildings.forEach(({ destination, body }) => {
      const near = activeDestination?.id === destination.id;
      body.material.emissive = near ? new THREE.Color(destination.accent) : new THREE.Color("#000000");
      body.material.emissiveIntensity = near ? 0.22 : 0;
    });

    const cameraOffset = new THREE.Vector3(Math.sin(cameraYaw) * cameraDistance, 7.2, Math.cos(cameraYaw) * cameraDistance);
    const cameraTarget = player.position.clone().add(new THREE.Vector3(0, 2.2, 0));
    camera.position.lerp(cameraTarget.clone().add(cameraOffset), 0.08);
    camera.lookAt(cameraTarget);
    player.position.y = Math.abs(Math.sin(elapsed * (moving ? 8 : 2))) * (moving ? 0.04 : 0.012);
    renderer.render(scene, camera);
    frame = requestAnimationFrame(render);
  }

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(campus);
  const intersectionObserver = new IntersectionObserver(([entry]) => {
    active = entry.isIntersecting;
    if (active) {
      resize();
      if (!frame) frame = requestAnimationFrame(render);
    } else if (frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  }, { threshold: 0.05 });
  intersectionObserver.observe(campus);

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    } else if (active && !frame) {
      frame = requestAnimationFrame(render);
    }
  });

  resize();
  frame = requestAnimationFrame(render);
  fallback?.remove();
} catch (error) {
  console.warn("Campus scene could not initialize. Destination navigation remains available.", error);
  canvas.hidden = true;
  fallback?.classList.add("is-visible");
}
