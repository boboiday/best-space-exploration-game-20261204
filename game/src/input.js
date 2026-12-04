// input.js — keyboard + mouse, in one place.
export function createInput(canvas) {
  const keys = new Set();
  const state = {
    forward: false,
    turnLeft: false,
    turnRight: false,
    brake: false,
    // Edge-triggered actions, consumed by main.js each frame.
    scanPressed: false,
    deliverPressed: false,
    restartPressed: false,
    click: null, // {x, y} in canvas pixels, consumed by main.js
    mouse: { x: 0, y: 0 },
  };

  function refresh() {
    state.forward = keys.has("KeyW") || keys.has("ArrowUp");
    state.turnLeft = keys.has("KeyA") || keys.has("ArrowLeft");
    state.turnRight = keys.has("KeyD") || keys.has("ArrowRight");
    state.brake = keys.has("Space");
  }

  window.addEventListener("keydown", (e) => {
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === "KeyE") state.scanPressed = true;
    if (e.code === "KeyF") state.deliverPressed = true;
    if (e.code === "KeyR") state.restartPressed = true;
    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) {
      e.preventDefault();
    }
    refresh();
  });
  window.addEventListener("keyup", (e) => {
    keys.delete(e.code);
    refresh();
  });
  window.addEventListener("blur", () => {
    keys.clear();
    refresh();
  });

  canvas.addEventListener("mousemove", (e) => {
    const rect = canvas.getBoundingClientRect();
    state.mouse.x = e.clientX - rect.left;
    state.mouse.y = e.clientY - rect.top;
  });
  canvas.addEventListener("click", (e) => {
    const rect = canvas.getBoundingClientRect();
    state.click = { x: e.clientX - rect.left, y: e.clientY - rect.top };
  });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  return state;
}
