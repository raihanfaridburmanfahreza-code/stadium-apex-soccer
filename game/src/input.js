// Unified keyboard and mouse controller with shot charging, perpendicular Magnus curl steering, and action edge buffers.

import { PHYSICS, WORLD } from './config.js';
import { unproject } from './projection.js';
import { clamp, normalize2 } from './rng.js';

export function createInputController(canvas, callbacks) {
  const keys = new Set();
  const state = {
    moveX: 0,
    moveY: 0,
    sprint: false,
    teamPress: false,
    mouseWorldX: null,
    mouseWorldY: null,
    mouseActive: false,
    shotCharging: false,
    shotCharge: 0,
    shotHoldSource: null, // 'mouse' | 'key' | null
    shotAimX: 1,
    shotAimY: 0,
    shotCurl: 0,
    shotStartMouseX: 0,
    shotStartMouseY: 0,
    // One-shot buffered edge triggers (consumed inside fixed timestep)
    queuedPass: false,
    queuedLob: false,
    queuedTackle: false,
    queuedSwitch: false,
    queuedShotRelease: null,
  };

  function screenToWorld(clientX, clientY, cameraTransform) {
    const rect = canvas.getBoundingClientRect();
    let sx = ((clientX - rect.left) / Math.max(1, rect.width)) * WORLD.width;
    let sy = ((clientY - rect.top) / Math.max(1, rect.height)) * WORLD.height;
    if (cameraTransform) {
      sx = (sx - WORLD.centerX) / cameraTransform.zoom + cameraTransform.cx;
      sy = (sy - WORLD.centerY) / cameraTransform.zoom + cameraTransform.cy;
    }
    return unproject(sx, sy);
  }

  function updateAxes() {
    let x = 0;
    let y = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
    state.moveX = x;
    state.moveY = y;
    state.sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
    state.teamPress = keys.has('KeyC') || keys.has('KeyP');
  }

  function beginShotCharge(source) {
    if (state.shotCharging) return;
    state.shotCharging = true;
    state.shotCharge = 0.08;
    state.shotHoldSource = source;
    state.shotCurl = 0;
    state.shotStartMouseX = state.mouseWorldX ?? WORLD.centerX;
    state.shotStartMouseY = state.mouseWorldY ?? WORLD.centerY;
  }

  function releaseShotCharge() {
    if (!state.shotCharging) return;
    state.queuedShotRelease = {
      power: clamp(state.shotCharge, 0.16, 1.0),
      aimX: state.shotAimX,
      aimY: state.shotAimY,
      curl: clamp(state.shotCurl, -1, 1),
    };
    state.shotCharging = false;
    state.shotCharge = 0;
    state.shotHoldSource = null;
    state.shotCurl = 0;
  }

  function cancelCharge() {
    state.shotCharging = false;
    state.shotCharge = 0;
    state.shotHoldSource = null;
    state.shotCurl = 0;
    state.queuedShotRelease = null;
  }

  function stepCharge(dt, controlled, attackDir) {
    if (!state.shotCharging || !controlled) return;
    state.shotCharge = clamp(state.shotCharge + dt / PHYSICS.shotChargeSec, 0, 1);

    if (state.shotHoldSource === 'mouse' && state.mouseWorldX !== null) {
      const base = normalize2(
        state.shotStartMouseX - controlled.x,
        state.shotStartMouseY - controlled.y,
      );
      state.shotAimX = base.x;
      state.shotAimY = base.y;
      // Drag mouse perpendicular to initial aim line to dial Magnus curl!
      const dragX = state.mouseWorldX - state.shotStartMouseX;
      const dragY = state.mouseWorldY - state.shotStartMouseY;
      const perp = dragX * -base.y + dragY * base.x;
      state.shotCurl = clamp(perp / 75, -1, 1);
    } else {
      const oppGoalX = attackDir > 0 ? WORLD.pitchRight : WORLD.pitchLeft;
      const base =
        Math.hypot(state.moveX, state.moveY) > 0.1
          ? normalize2(state.moveX, state.moveY)
          : normalize2(oppGoalX - controlled.x, WORLD.centerY - controlled.y);
      if (state.shotCharge < 0.24) {
        state.shotAimX = base.x;
        state.shotAimY = base.y;
      } else if (Math.hypot(state.moveX, state.moveY) > 0.1) {
        // Steer perpendicular with WASD/Arrows during hold to apply real bend
        const perp = state.moveX * -state.shotAimY + state.moveY * state.shotAimX;
        state.shotCurl = clamp(state.shotCurl + perp * dt * 2.8, -1, 1);
      }
    }
  }

  window.addEventListener('keydown', (e) => {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(code)) {
      if (callbacks.isGameplayActive()) e.preventDefault();
    }
    if (e.repeat) return;

    if (code === 'Escape') {
      callbacks.onEscape();
      return;
    }
    if (code === 'KeyM') {
      callbacks.onToggleSound();
      return;
    }
    if (code === 'KeyV') {
      callbacks.onToggleCamera();
      return;
    }
    if (code === 'Digit1') { callbacks.onMentality('defensive'); return; }
    if (code === 'Digit2') { callbacks.onMentality('balanced'); return; }
    if (code === 'Digit3') { callbacks.onMentality('press'); return; }

    if (code === 'Enter' && !callbacks.isGameplayActive()) {
      callbacks.onConfirmOverlay();
      return;
    }

    keys.add(code);
    updateAxes();

    if (!callbacks.isGameplayActive()) return;
    callbacks.onUserGesture();

    if (code === 'Space') {
      state.queuedPass = true;
      state.queuedTackle = true;
    } else if (code === 'KeyE') {
      state.queuedLob = true;
    } else if (code === 'KeyK') {
      state.queuedTackle = true;
    } else if (code === 'KeyQ' || code === 'Tab') {
      state.queuedSwitch = true;
    } else if (code === 'KeyJ' || code === 'KeyF') {
      beginShotCharge('key');
    }
  });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
    updateAxes();
    if ((e.code === 'KeyJ' || e.code === 'KeyF') && state.shotHoldSource === 'key') {
      releaseShotCharge();
    }
  });

  window.addEventListener('blur', () => {
    keys.clear();
    updateAxes();
    cancelCharge();
  });

  canvas.addEventListener('pointermove', (e) => {
    const pt = screenToWorld(e.clientX, e.clientY, callbacks.getCamera());
    state.mouseWorldX = pt.x;
    state.mouseWorldY = pt.y;
    state.mouseActive = true;
  });

  canvas.addEventListener('pointerleave', () => {
    state.mouseActive = false;
  });

  canvas.addEventListener('pointerdown', (e) => {
    if (!callbacks.isGameplayActive()) return;
    canvas.focus({ preventScroll: true });
    callbacks.onUserGesture();
    const pt = screenToWorld(e.clientX, e.clientY, callbacks.getCamera());
    state.mouseWorldX = pt.x;
    state.mouseWorldY = pt.y;
    state.mouseActive = true;
    if (e.button === 0) {
      beginShotCharge('mouse');
    } else if (e.button === 2) {
      e.preventDefault();
      state.queuedPass = true;
      state.queuedTackle = true;
    }
  });

  window.addEventListener('pointerup', (e) => {
    if (e.button === 0 && state.shotHoldSource === 'mouse') {
      releaseShotCharge();
    }
  });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    state,
    stepCharge,
    cancelCharge,
    clearEdges() {
      state.queuedPass = false;
      state.queuedLob = false;
      state.queuedTackle = false;
      state.queuedSwitch = false;
      state.queuedShotRelease = null;
    },
  };
}
