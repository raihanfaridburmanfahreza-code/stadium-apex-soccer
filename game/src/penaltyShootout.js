// Interactive Best-of-5 + Sudden-Death Penalty Shootout engine (kicker aim/charge + keeper dive anticipation).

import { WORLD } from './config.js';
import { clamp } from './rng.js';

export class PenaltyShootout {
  constructor() {
    this.active = false;
    this.reset();
  }

  reset() {
    this.active = false;
    this.turnTeam = 'home'; // 'home' (user kicks) | 'away' (user dives as keeper)
    this.stage = 'ready';   // 'ready' | 'flight' | 'result' | 'done'
    this.stageTimer = 0;
    this.results = { home: [], away: [] }; // array of 'goal' | 'save' | 'miss'
    this.score = { home: 0, away: 0 };
    this.kickerIdx = { home: 0, away: 0 };
    this.aimY = WORLD.centerY;
    this.aimZ = 22;
    this.keeperDiveTargetY = WORLD.centerY;
    this.lastOutcome = '';
    this.winner = null;
    this.spotX = WORLD.pitchRight - WORLD.penaltySpotDist;
    this.spotY = WORLD.centerY;
    this.goalX = WORLD.pitchRight;
  }

  start() {
    this.reset();
    this.active = true;
    this.turnTeam = 'home';
    this.stage = 'ready';
    this.stageTimer = 0;
  }

  canTeamStillCatch() {
    const hTaken = this.results.home.length;
    const aTaken = this.results.away.length;
    if (hTaken <= 5 && aTaken <= 5) {
      const hRem = 5 - hTaken;
      const aRem = 5 - aTaken;
      if (this.score.home > this.score.away + aRem) return 'home';
      if (this.score.away > this.score.home + hRem) return 'away';
      return null;
    }
    // Sudden death: check after equal kicks taken
    if (hTaken === aTaken && this.score.home !== this.score.away) {
      return this.score.home > this.score.away ? 'home' : 'away';
    }
    return null;
  }

  recordKick(outcome) {
    const t = this.turnTeam;
    this.results[t].push(outcome);
    if (outcome === 'goal') this.score[t] += 1;
    this.lastOutcome = outcome;
    this.stage = 'result';
    this.stageTimer = 1.65;
    this.kickerIdx[t] = (this.kickerIdx[t] + 1) % 6;
    const w = this.canTeamStillCatch();
    if (w) {
      this.winner = w;
    }
  }

  advanceTurn() {
    if (this.winner) {
      this.stage = 'done';
      return true;
    }
    this.turnTeam = this.turnTeam === 'home' ? 'away' : 'home';
    this.stage = 'ready';
    this.stageTimer = 0;
    this.aimY = WORLD.centerY;
    this.aimZ = 22;
    this.keeperDiveTargetY = WORLD.centerY;
    return false;
  }

  setTargetFromInput(moveY, moveX, mouseWorldY, mouseActive, dt) {
    const minY = WORLD.centerY - WORLD.goalHalfH + 6;
    const maxY = WORLD.centerY + WORLD.goalHalfH - 6;
    if (mouseActive && mouseWorldY !== null) {
      this.aimY = clamp(mouseWorldY, minY - 12, maxY + 12);
    } else if (Math.abs(moveY) > 0.05) {
      this.aimY = clamp(this.aimY + moveY * 185 * dt, minY - 8, maxY + 8);
    }
    if (Math.abs(moveX) > 0.05) {
      this.aimZ = clamp(this.aimZ + moveX * 60 * dt, 8, WORLD.goalCrossbarZ - 6);
    }
    this.keeperDiveTargetY = clamp(this.aimY, minY, maxY);
  }

  summaryPips(team) {
    const arr = this.results[team];
    const slots = Math.max(5, arr.length);
    const out = [];
    for (let i = 0; i < slots; i++) out.push(arr[i] ?? 'pending');
    return out;
  }
}
