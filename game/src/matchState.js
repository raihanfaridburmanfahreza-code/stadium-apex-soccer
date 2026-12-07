// Match lifecycle state machine, broadcast clock, Apex Cup progression, shot map log, and real match telemetry.

import { CLUBS, CUP_STAGE_NAMES, getClubById, MATCH_MODES, WORLD } from './config.js';

export class MatchState {
  constructor() {
    this.phase = 'title'; // 'title' | 'kickoff' | 'playing' | 'setpiece' | 'goal' | 'halftime' | 'paused' | 'fulltime'
    this.previousPhase = 'playing';
    this.modeId = 'arcade';
    this.difficultyId = 'pro';
    this.homeClubId = 'solaris';
    this.awayClubId = 'fjord';
    this.homeFormationId = 'diamond';
    this.awayFormationId = 'control';
    this.mentalityId = 'balanced';
    this.cameraMode = 'full'; // 'full' | 'tv'
    this.cupRound = 0; // 0..2
    this.cupOpponents = [];
    this.resetStats();
  }

  get mode() {
    return MATCH_MODES[this.modeId] ?? MATCH_MODES.arcade;
  }

  get homeClub() {
    return getClubById(this.homeClubId);
  }

  get awayClub() {
    return getClubById(this.awayClubId);
  }

  resetStats() {
    this.score = { home: 0, away: 0 };
    this.half = 1; // 1 | 2 | 3 (Golden Goal extra time in Cup)
    this.elapsedInHalf = 0;
    this.totalElapsed = 0;
    this.homeAttackDir = 1; // 1 = left->right, -1 = right->left
    this.kickoffTeam = 'home';
    this.phaseTimer = 0;
    this.setPieceInfo = null;
    this.lastGoal = null;
    this.goalLog = [];
    this.shotLog = [];
    this.stats = {
      possessionSec: { home: 0, away: 0 },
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
    const formCycle = ['control', 'blitz', 'counter'];
    this.awayFormationId = formCycle[this.cupRound % formCycle.length];
    return true;
  }

  competitionBadgeText() {
    if (this.modeId === 'cup') {
      return `CUP ${['QF', 'SF', 'FINAL'][this.cupRound] ?? 'LIVE'}`;
    }
    return this.modeId === 'pro' ? 'APEX PRO' : 'APEX LIVE';
  }

  cupStageLabel() {
    return CUP_STAGE_NAMES[this.cupRound] ?? 'MATCH';
  }

  formatClock() {
    const sec = Math.floor(this.totalElapsed);
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  virtualMinute() {
    const fullSec = this.mode.halfDuration * 2;
    if (this.half === 3) return Math.min(120, 91 + Math.floor(this.elapsedInHalf * 0.7));
    return Math.max(1, Math.min(90, Math.round((this.totalElapsed / fullSec) * 90)));
  }

  recordPossession(team, dt) {
    if (team === 'home' || team === 'away') {
      this.stats.possessionSec[team] += dt;
    }
  }

  recordPassAttempt(player) {
    this.stats.passesAttempted[player.team] += 1;
  }

  recordPassComplete(team, passer) {
    this.stats.passesCompleted[team] += 1;
    if (passer) passer.passesCompleted += 1;
  }

  recordTackle(team) {
    this.stats.tacklesWon[team] += 1;
  }

  recordShot(player, x, y, kmh) {
    this.stats.shots[player.team] += 1;
    if (kmh > this.stats.topShotKmh) this.stats.topShotKmh = kmh;
    const attackDir = player.team === 'home' ? this.homeAttackDir : -this.homeAttackDir;
    // Normalize shot position into home-left -> away-right visual convention for clean shot map
    const rawNx = (x - WORLD.pitchLeft) / WORLD.pitchWidth;
    const rawNy = (y - WORLD.pitchTop) / WORLD.pitchHeight;
    const nx = player.team === 'home'
      ? (attackDir > 0 ? rawNx : 1 - rawNx)
      : (attackDir < 0 ? rawNx : 1 - rawNx);
    const ny = player.team === 'home'
      ? (attackDir > 0 ? rawNy : 1 - rawNy)
      : (attackDir < 0 ? rawNy : 1 - rawNy);
    this.shotLog.push({
      team: player.team,
      nx,
      ny,
      outcome: 'miss',
      kmh,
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

  recordGoal(scoringTeam, scorer, speedKmh, curled, goalSide, trajectory) {
    this.score[scoringTeam] += 1;
    this.stats.shotsOnTarget[scoringTeam] += 1;
    if (speedKmh > this.stats.topShotKmh) this.stats.topShotKmh = speedKmh;
    const club = scoringTeam === 'home' ? this.homeClub : this.awayClub;
    const minute = this.virtualMinute();
    const isOwnGoal = scorer && scorer.team !== scoringTeam;
    if (scorer && !isOwnGoal) scorer.goals += 1;

    // Upgrade most recent matching shot record to 'goal'
    let upgraded = false;
    for (let i = this.shotLog.length - 1; i >= 0; i--) {
      if (this.shotLog[i].team === scoringTeam && this.shotLog[i].outcome !== 'goal') {
        this.shotLog[i].outcome = 'goal';
        upgraded = true;
        break;
      }
    }
    if (!upgraded) {
      this.shotLog.push({
        team: scoringTeam,
        nx: scoringTeam === 'home' ? 0.84 : 0.16,
        ny: 0.5,
        outcome: 'goal',
        kmh: speedKmh || 78,
        scorer: scorer ? scorer.name : club.roster[5].name,
        minute,
      });
    }

    const entry = {
      team: scoringTeam,
      clubName: club.name,
      clubCode: club.code,
      clubColor: club.primary,
      num: scorer ? scorer.num : 9,
      scorerName: isOwnGoal ? `${scorer.name} (OG)` : (scorer ? scorer.name : club.roster[5].name),
      minute,
      speedKmh: Math.max(48, speedKmh || 76),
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
    const h = this.stats.possessionSec.home;
    const a = this.stats.possessionSec.away;
    const tot = h + a;
    if (tot < 0.1) return { home: 50, away: 50 };
    const homePct = Math.round((h / tot) * 100);
    return { home: homePct, away: 100 - homePct };
  }

  passAccuracyPct(team) {
    const att = this.stats.passesAttempted[team];
    if (att === 0) return 0;
    return Math.round((this.stats.passesCompleted[team] / att) * 100);
  }

  pickManOfTheMatch(players) {
    let best = players[5] ?? players[0];
    let bestScore = -1;
    for (const p of players) {
      const rating = p.goals * 45 + p.saves * 16 + p.tacklesWon * 10 + p.passesCompleted * 3 + (p.team === 'home' && this.score.home > this.score.away ? 6 : 0);
      if (rating > bestScore) {
        bestScore = rating;
        best = p;
      }
    }
    return best;
  }

  recordStaminaSample(players) {
    let hs = 0;
    let hc = 0;
    let as = 0;
    let ac = 0;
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
    if (this.stats.staminaSamples > 0) {
      return Math.round(this.stats.staminaSum[team] / this.stats.staminaSamples);
    }
    const list = players.filter((p) => p.team === team && !p.isKeeper);
    if (list.length === 0) return 100;
    const sum = list.reduce((acc, p) => acc + p.stamina, 0);
    return Math.round(sum / list.length);
  }
}
