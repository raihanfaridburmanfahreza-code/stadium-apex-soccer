// Match lifecycle state machine, broadcast clock, live Expected Goals (xG), Apex Cup bracket, shot log & telemetry.

import { CLUBS, CUP_STAGE_NAMES, getAtmosphereById, getClubById, MATCH_MODES, WORLD } from './config.js';

export class MatchState {
  constructor() {
    this.phase = 'title'; // 'title'|'kickoff'|'playing'|'setpiece'|'goal'|'halftime'|'paused'|'penalty'|'fulltime'
    this.previousPhase = 'playing';
    this.modeId = 'arcade';
    this.difficultyId = 'pro';
    this.atmosphereId = 'night';
    this.homeClubId = 'solaris';
    this.awayClubId = 'fjord';
    this.homeFormationId = 'control';
    this.awayFormationId = 'counter';
    this.mentalityId = 'balanced';
    this.cameraMode = 'full';
    this.cupRound = 0;
    this.cupOpponents = [];
    this.resetStats();
  }

  get mode() { return MATCH_MODES[this.modeId] ?? MATCH_MODES.arcade; }
  get homeClub() { return getClubById(this.homeClubId); }
  get awayClub() { return getClubById(this.awayClubId); }
  get atmosphere() { return getAtmosphereById(this.atmosphereId); }

  resetStats() {
    this.score = { home: 0, away: 0 };
    this.penaltyScore = null; // { home, away } when decided by penalties
    this.half = 1;
    this.elapsedInHalf = 0;
    this.totalElapsed = 0;
    this.homeAttackDir = 1;
    this.kickoffTeam = 'home';
    this.phaseTimer = 0;
    this.setPieceInfo = null;
    this.lastGoal = null;
    this.goalLog = [];
    this.shotLog = [];
    this.closingQuote = '';
    this.stats = {
      possessionSec: { home: 0, away: 0 },
      xg: { home: 0, away: 0 },
      shots: { home: 0, away: 0 },
      shotsOnTarget: { home: 0, away: 0 },
      passesAttempted: { home: 0, away: 0 },
      passesCompleted: { home: 0, away: 0 },
      tacklesWon: { home: 0, away: 0 },
      saves: { home: 0, away: 0 },
      topShotKmh: 0,
      staminaSum: { home: 0, away: 0 },
      staminaSamples: 0,
    };
  }

  prepareCupBracket() {
    const others = CLUBS.filter((c) => c.id !== this.homeClubId).map((c) => c.id);
    this.cupOpponents = others.slice(0, 3);
    this.cupRound = 0;
    if (this.cupOpponents[0]) this.awayClubId = this.cupOpponents[0];
  }

  advanceCupRound() {
    if (this.modeId !== 'cup' || this.cupRound >= this.cupOpponents.length - 1) return false;
    this.cupRound += 1;
    this.awayClubId = this.cupOpponents[this.cupRound];
    this.awayFormationId = ['counter', 'blitz', 'diamond'][this.cupRound % 3];
    return true;
  }

  competitionBadgeText() {
    if (this.phase === 'penalty' || this.modeId === 'penalties') return 'PENALTIES';
    if (this.modeId === 'cup') return `CUP ${['QF', 'SF', 'FINAL'][this.cupRound] ?? 'LIVE'}`;
    return this.modeId === 'pro' ? 'APEX PRO' : 'APEX LIVE';
  }

  cupStageLabel() {
    return CUP_STAGE_NAMES[this.cupRound] ?? 'MATCH';
  }

  formatClock() {
    const sec = Math.floor(this.totalElapsed);
    return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
  }

  virtualMinute() {
    const fullSec = Math.max(1, this.mode.halfDuration * 2);
    if (this.modeId === 'penalties') return 120;
    if (this.half === 3) return Math.min(120, 91 + Math.floor(this.elapsedInHalf * 0.7));
    return Math.max(1, Math.min(90, Math.round((this.totalElapsed / fullSec) * 90)));
  }

  recordPossession(team, dt) {
    if (team === 'home' || team === 'away') this.stats.possessionSec[team] += dt;
  }

  recordPassAttempt(player) { this.stats.passesAttempted[player.team] += 1; }

  recordPassComplete(team, passer) {
    this.stats.passesCompleted[team] += 1;
    if (passer) passer.passesCompleted += 1;
  }

  recordTackle(team) { this.stats.tacklesWon[team] += 1; }

  recordShot(player, x, y, kmh, xg = 0.14) {
    this.stats.shots[player.team] += 1;
    this.stats.xg[player.team] = Number((this.stats.xg[player.team] + xg).toFixed(2));
    if (kmh > this.stats.topShotKmh) this.stats.topShotKmh = kmh;
    const attackDir = player.team === 'home' ? this.homeAttackDir : -this.homeAttackDir;
    const rawNx = (x - WORLD.pitchLeft) / WORLD.pitchWidth;
    const rawNy = (y - WORLD.pitchTop) / WORLD.pitchHeight;
    const flip = (player.team === 'home') ? attackDir < 0 : attackDir > 0;
    this.shotLog.push({
      team: player.team,
      nx: flip ? 1 - rawNx : rawNx,
      ny: flip ? 1 - rawNy : rawNy,
      outcome: 'miss',
      kmh,
      xg,
      scorer: player.name,
      minute: this.virtualMinute(),
    });
  }

  recordSave(keeperTeam, shotOrigin = null) {
    this.stats.saves[keeperTeam] += 1;
    const shooterTeam = keeperTeam === 'home' ? 'away' : 'home';
    if (shotOrigin) {
      this.stats.shotsOnTarget[shooterTeam] += 1;
      for (let i = this.shotLog.length - 1; i >= 0; i--) {
        if (this.shotLog[i].team === shooterTeam && this.shotLog[i].outcome === 'miss') {
          this.shotLog[i].outcome = 'save';
          break;
        }
      }
    }
  }

  recordGoal(scoringTeam, scorer, speedKmh, curled, goalSide, trajectory, shotXg = 0.24) {
    this.score[scoringTeam] += 1;
    this.stats.shotsOnTarget[scoringTeam] += 1;
    if (speedKmh > this.stats.topShotKmh) this.stats.topShotKmh = speedKmh;
    const club = scoringTeam === 'home' ? this.homeClub : this.awayClub;
    const minute = this.virtualMinute();
    const isOwnGoal = scorer && scorer.team !== scoringTeam;
    if (scorer && !isOwnGoal) scorer.goals += 1;

    let upgraded = false;
    let recordedXg = shotXg;
    for (let i = this.shotLog.length - 1; i >= 0; i--) {
      if (this.shotLog[i].team === scoringTeam && this.shotLog[i].outcome !== 'goal') {
        this.shotLog[i].outcome = 'goal';
        recordedXg = this.shotLog[i].xg ?? shotXg;
        upgraded = true;
        break;
      }
    }
    if (!upgraded) {
      this.stats.xg[scoringTeam] = Number((this.stats.xg[scoringTeam] + recordedXg).toFixed(2));
      this.shotLog.push({
        team: scoringTeam,
        nx: scoringTeam === 'home' ? 0.84 : 0.16,
        ny: 0.5,
        outcome: 'goal',
        kmh: speedKmh || 82,
        xg: recordedXg,
        scorer: scorer ? scorer.name : club.roster[6].name,
        minute,
      });
    }

    const entry = {
      team: scoringTeam,
      clubName: club.name,
      clubCode: club.code,
      clubColor: club.primary,
      num: scorer ? scorer.num : 9,
      scorerName: isOwnGoal ? `${scorer.name} (OG)` : (scorer ? scorer.name : club.roster[6].name),
      minute,
      speedKmh: Math.max(48, speedKmh || 80),
      xg: Number((recordedXg || 0.22).toFixed(2)),
      tag: curled ? 'CURLED STRIKE' : speedKmh >= 96 ? 'TOP-CORNER ROCKET' : 'CLEAN FINISH',
      goalSide,
      scoreline: `${this.score.home} - ${this.score.away}`,
      trajectory: trajectory ? trajectory.map((pt) => ({ ...pt })) : [],
    };
    this.lastGoal = entry;
    this.goalLog.push(entry);
    return entry;
  }

  possessionPct() {
    const tot = this.stats.possessionSec.home + this.stats.possessionSec.away;
    if (tot < 0.1) return { home: 50, away: 50 };
    const h = Math.round((this.stats.possessionSec.home / tot) * 100);
    return { home: h, away: 100 - h };
  }

  passAccuracyPct(team) {
    const att = this.stats.passesAttempted[team];
    return att === 0 ? 0 : Math.round((this.stats.passesCompleted[team] / att) * 100);
  }

  recordStaminaSample(players) {
    let hs = 0; let hc = 0; let as = 0; let ac = 0;
    for (const p of players) {
      if (p.isKeeper) continue;
      if (p.team === 'home') { hs += p.stamina; hc++; }
      else { as += p.stamina; ac++; }
    }
    if (hc > 0) this.stats.staminaSum.home += hs / hc;
    if (ac > 0) this.stats.staminaSum.away += as / ac;
    this.stats.staminaSamples += 1;
  }

  averageStamina(players, team) {
    if (this.stats.staminaSamples > 0) return Math.round(this.stats.staminaSum[team] / this.stats.staminaSamples);
    const list = players.filter((p) => p.team === team && !p.isKeeper);
    return list.length === 0 ? 100 : Math.round(list.reduce((a, p) => a + p.stamina, 0) / list.length);
  }

  pickManOfTheMatch(players) {
    let best = players[6] ?? players[0];
    let bestScore = -1;
    for (const p of players) {
      const r = p.goals * 45 + p.saves * 16 + p.tacklesWon * 10 + p.passesCompleted * 3 +
        (p.team === 'home' && this.score.home > this.score.away ? 6 : 0);
      if (r > bestScore) { bestScore = r; best = p; }
    }
    return best;
  }
}
