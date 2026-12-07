// DOM broadcast UI controller: scorebug, pre-match setup, goal lower-third, half-time card, and full-time shot-map report.

import { CLUBS, DIFFICULTIES, FORMATIONS, MENTALITIES } from './config.js';
import { clamp } from './rng.js';

export function createUiController(match, handlers) {
  const el = {
    root: document.documentElement,
    scorebug: document.getElementById('scorebug'),
    bugComp: document.getElementById('bug-competition'),
    bugHomeStripe: document.getElementById('bug-home-stripe'),
    bugAwayStripe: document.getElementById('bug-away-stripe'),
    bugHomeCode: document.getElementById('bug-home-code'),
    bugAwayCode: document.getElementById('bug-away-code'),
    bugHomeScore: document.getElementById('bug-home-score'),
    bugAwayScore: document.getElementById('bug-away-score'),
    bugHalf: document.getElementById('bug-half'),
    bugTime: document.getElementById('bug-time'),
    bugTactic: document.getElementById('bug-tactic'),
    toolbar: document.getElementById('hud-toolbar'),
    btnCamera: document.getElementById('btn-camera'),
    btnSound: document.getElementById('btn-sound'),
    btnPause: document.getElementById('btn-pause'),
    tacticBtns: [...document.querySelectorAll('[data-mentality]')],
    eventPill: document.getElementById('event-pill'),
    eventDot: document.getElementById('event-pill-dot'),
    eventText: document.getElementById('event-pill-text'),
    goalBanner: document.getElementById('goal-banner'),
    goalAccent: document.getElementById('goal-banner-accent'),
    goalScorer: document.getElementById('goal-banner-scorer'),
    goalDetail: document.getElementById('goal-banner-detail'),
    goalScore: document.getElementById('goal-banner-score'),
    bottomHud: document.getElementById('bottom-hud'),
    hudPlayerNum: document.getElementById('hud-player-num'),
    hudPlayerName: document.getElementById('hud-player-name'),
    hudPlayerRole: document.getElementById('hud-player-role'),
    hudStaminaFill: document.getElementById('hud-stamina-fill'),
    shotMeterWrap: document.getElementById('shot-meter-wrap'),
    hudShotLabel: document.getElementById('hud-shot-label'),
    hudCurlLabel: document.getElementById('hud-curl-label'),
    hudShotFill: document.getElementById('hud-shot-fill'),
    titleOverlay: document.getElementById('title-overlay'),
    homeClubList: document.getElementById('home-club-list'),
    awayClubList: document.getElementById('away-club-list'),
    formationList: document.getElementById('formation-list'),
    modeBtns: [...document.querySelectorAll('[data-mode]')],
    diffBtns: [...document.querySelectorAll('[data-diff]')],
    btnKickoff: document.getElementById('btn-kickoff'),
    halftimeOverlay: document.getElementById('halftime-overlay'),
    htHomeName: document.getElementById('ht-home-name'),
    htAwayName: document.getElementById('ht-away-name'),
    htScore: document.getElementById('ht-score'),
    htStats: document.getElementById('ht-stats'),
    btnSecondHalf: document.getElementById('btn-second-half'),
    pauseOverlay: document.getElementById('pause-overlay'),
    pauseMatchup: document.getElementById('pause-matchup'),
    btnResume: document.getElementById('btn-resume'),
    btnRestart: document.getElementById('btn-restart'),
    btnToTitle: document.getElementById('btn-to-title'),
    fulltimeOverlay: document.getElementById('fulltime-overlay'),
    ftKicker: document.getElementById('ft-kicker'),
    ftVerdict: document.getElementById('ft-verdict'),
    ftHomeCrest: document.getElementById('ft-home-crest'),
    ftAwayCrest: document.getElementById('ft-away-crest'),
    ftHomeName: document.getElementById('ft-home-name'),
    ftAwayName: document.getElementById('ft-away-name'),
    ftHomeForm: document.getElementById('ft-home-form'),
    ftAwayForm: document.getElementById('ft-away-form'),
    ftScore: document.getElementById('ft-score'),
    ftStats: document.getElementById('ft-stats'),
    ftTopSpeed: document.getElementById('ft-top-speed'),
    ftMotm: document.getElementById('ft-motm'),
    ftAvgStam: document.getElementById('ft-avg-stam'),
    shotmapCanvas: document.getElementById('shotmap-canvas'),
    ftGoalLog: document.getElementById('ft-goal-log'),
    btnNextCup: document.getElementById('btn-next-cup'),
    btnRematch: document.getElementById('btn-rematch'),
    btnFtTitle: document.getElementById('btn-ft-title'),
  };

  function clubSwatchStyle(club) {
    if (club.pattern === 'hoops') return `linear-gradient(180deg, ${club.primary} 33%, ${club.secondary} 33%, ${club.secondary} 66%, ${club.primary} 66%)`;
    if (club.pattern === 'sash') return `linear-gradient(135deg, ${club.primary} 38%, ${club.secondary} 38%, ${club.secondary} 62%, ${club.primary} 62%)`;
    if (club.pattern === 'stripes') return `repeating-linear-gradient(90deg, ${club.primary} 0 6px, ${club.secondary} 6px 12px)`;
    return `linear-gradient(160deg, ${club.primary} 45%, ${club.secondary} 45%, ${club.secondary} 68%, ${club.primary} 68%)`;
  }

  function renderClubPickers() {
    el.homeClubList.textContent = '';
    el.awayClubList.textContent = '';

    for (const side of ['home', 'away']) {
      const container = side === 'home' ? el.homeClubList : el.awayClubList;
      const selectedId = side === 'home' ? match.homeClubId : match.awayClubId;
      for (const club of CLUBS) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `club-card${club.id === selectedId ? ' is-selected' : ''}`;
        btn.setAttribute('role', 'radio');
        btn.setAttribute('aria-checked', String(club.id === selectedId));

        const sw = document.createElement('span');
        sw.className = 'club-swatch';
        sw.style.background = clubSwatchStyle(club);
        const tag = document.createElement('span');
        tag.className = 'swatch-tag';
        tag.textContent = club.code;
        sw.append(tag);

        const meta = document.createElement('span');
        meta.className = 'club-meta';
        const nm = document.createElement('div');
        nm.className = 'club-name';
        nm.textContent = club.name;
        const st = document.createElement('div');
        st.className = 'club-style';
        st.textContent = club.style;
        meta.append(nm, st);

        const ovr = document.createElement('span');
        ovr.className = 'club-ovr';
        ovr.textContent = String(club.ovr);

        btn.append(sw, meta, ovr);
        btn.addEventListener('click', () => {
          handlers.onSelectClub(side, club.id);
          renderClubPickers();
          syncThemeColors();
        });
        container.append(btn);
      }
    }
  }

  function renderFormationPicker() {
    el.formationList.textContent = '';
    for (const form of Object.values(FORMATIONS)) {
      const btn = document.createElement('button');
      btn.type = 'button';
      const active = form.id === match.homeFormationId;
      btn.className = `pick-btn${active ? ' is-active' : ''}`;
      btn.setAttribute('aria-pressed', String(active));
      btn.textContent = form.name;
      btn.addEventListener('click', () => {
        handlers.onSelectFormation(form.id);
        renderFormationPicker();
      });
      el.formationList.append(btn);
    }
  }

  function syncThemeColors() {
    const hc = match.homeClub;
    const ac = match.awayClub;
    const homeUi = hc.primary === '#f8fafc' ? hc.secondary : hc.primary;
    const awayUi = ac.primary === '#f8fafc' ? ac.secondary : ac.primary;
    el.root.style.setProperty('--home-color', homeUi);
    el.root.style.setProperty('--away-color', awayUi);
    el.bugHomeStripe.style.background = homeUi;
    el.bugAwayStripe.style.background = awayUi;
    el.bugHomeCode.textContent = hc.code;
    el.bugAwayCode.textContent = ac.code;
  }

  function buildStatBars(container, rows) {
    container.textContent = '';
    for (const r of rows) {
      const total = r.homeNum + r.awayNum;
      let hp = 50;
      let ap = 50;
      if (total > 0) {
        if (r.homeNum === 0) { hp = 0; ap = 100; }
        else if (r.awayNum === 0) { hp = 100; ap = 0; }
        else {
          hp = clamp((r.homeNum / total) * 100, 4, 96);
          ap = 100 - hp;
        }
      }
      const row = document.createElement('div');
      row.className = 'stat-row';

      const head = document.createElement('div');
      head.className = 'stat-head';
      const s1 = document.createElement('span');
      s1.textContent = r.homeText;
      const sl = document.createElement('span');
      sl.className = 'stat-label';
      sl.textContent = r.label;
      const s2 = document.createElement('span');
      s2.textContent = r.awayText;
      head.append(s1, sl, s2);

      const track = document.createElement('div');
      track.className = 'stat-track';
      if (hp === 0 || ap === 0) track.style.gap = '0px';
      const bh = document.createElement('div');
      bh.className = 'stat-home';
      bh.style.width = `${hp}%`;
      const ba = document.createElement('div');
      ba.className = 'stat-away';
      ba.style.width = `${ap}%`;
      track.append(bh, ba);

      row.append(head, track);
      container.append(row);
    }
  }

  function buildTelemetryRows() {
    const poss = match.possessionPct();
    const hpAcc = match.passAccuracyPct('home');
    const apAcc = match.passAccuracyPct('away');
    return [
      { label: 'POSSESSION', homeNum: poss.home, awayNum: poss.away, homeText: `${poss.home}%`, awayText: `${poss.away}%` },
      { label: 'SHOTS (ON TARGET)', homeNum: match.stats.shots.home, awayNum: match.stats.shots.away, homeText: `${match.stats.shots.home} (${match.stats.shotsOnTarget.home})`, awayText: `${match.stats.shots.away} (${match.stats.shotsOnTarget.away})` },
      { label: 'PASS ACCURACY', homeNum: hpAcc, awayNum: apAcc, homeText: `${hpAcc}%`, awayText: `${apAcc}%` },
      { label: 'TACKLES WON', homeNum: match.stats.tacklesWon.home, awayNum: match.stats.tacklesWon.away, homeText: String(match.stats.tacklesWon.home), awayText: String(match.stats.tacklesWon.away) },
      { label: 'KEEPER SAVES', homeNum: match.stats.saves.home, awayNum: match.stats.saves.away, homeText: String(match.stats.saves.home), awayText: String(match.stats.saves.away) },
    ];
  }

  function renderShotMapCanvas() {
    const canvas = el.shotmapCanvas;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const pad = 12;
    const pw = w - pad * 2;
    const ph = h - pad * 2;

    ctx.fillStyle = '#123e21';
    ctx.fillRect(0, 0, w, h);

    // Striped mini pitch
    const sw = pw / 8;
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#1c6332' : '#23753d';
      ctx.fillRect(pad + i * sw, pad, sw + 0.5, ph);
    }

    // Markings
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.7)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(pad, pad, pw, ph);
    ctx.beginPath();
    ctx.moveTo(w * 0.5, pad);
    ctx.lineTo(w * 0.5, pad + ph);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.5, 24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeRect(pad, h * 0.5 - 48, 48, 96);
    ctx.strokeRect(pad + pw - 48, h * 0.5 - 48, 48, 96);

    // Goal mouths
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(pad - 6, h * 0.5 - 20, 6, 40);
    ctx.fillRect(pad + pw, h * 0.5 - 20, 6, 40);

    // High-contrast direction header pills
    ctx.font = '800 10px Bahnschrift, "Segoe UI", sans-serif';
    ctx.fillStyle = 'rgba(7, 12, 22, 0.78)';
    ctx.fillRect(pad + 5, pad + 4, 82, 15);
    ctx.fillRect(pad + pw - 87, pad + 4, 82, 15);
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'left';
    ctx.fillText(`${match.homeClub.code} ATK >>`, pad + 10, pad + 14.5);
    ctx.textAlign = 'right';
    ctx.fillText(`<< ${match.awayClub.code} ATK`, pad + pw - 10, pad + 14.5);

    // Shot markers with subtle lines to target goal
    for (const s of match.shotLog) {
      const sx = pad + clamp(s.nx, 0.03, 0.97) * pw;
      const sy = pad + clamp(s.ny, 0.05, 0.95) * ph;
      const gx = s.team === 'home' ? pad + pw : pad;
      const gy = h * 0.5;

      if (s.outcome === 'goal') {
        ctx.strokeStyle = 'rgba(245, 184, 46, 0.7)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(gx, gy);
        ctx.stroke();
      }

      ctx.beginPath();
      const rad = s.outcome === 'goal' ? 6.5 : s.outcome === 'save' ? 4.8 : 3.8;
      ctx.arc(sx, sy, rad, 0, Math.PI * 2);
      ctx.fillStyle = s.outcome === 'goal' ? '#f5b82e' : s.outcome === 'save' ? '#38bdf8' : '#cbd5e1';
      ctx.fill();
      ctx.strokeStyle = s.outcome === 'goal' ? '#ffffff' : '#09101c';
      ctx.lineWidth = s.outcome === 'goal' ? 1.8 : 1.1;
      ctx.stroke();
    }
  }

  function showFullTimeReport(players) {
    const hc = match.homeClub;
    const ac = match.awayClub;
    const hScore = match.score.home;
    const aScore = match.score.away;
    const form = FORMATIONS[match.homeFormationId] ?? FORMATIONS.diamond;
    const diff = DIFFICULTIES[match.difficultyId] ?? DIFFICULTIES.pro;

    el.ftHomeCrest.textContent = '';
    el.ftAwayCrest.textContent = '';
    const ht = document.createElement('span');
    ht.className = 'swatch-tag';
    ht.textContent = hc.code;
    const at = document.createElement('span');
    at.className = 'swatch-tag';
    at.textContent = ac.code;
    el.ftHomeCrest.append(ht);
    el.ftAwayCrest.append(at);
    el.ftHomeCrest.style.background = clubSwatchStyle(hc);
    el.ftAwayCrest.style.background = clubSwatchStyle(ac);

    el.ftHomeName.textContent = hc.name;
    el.ftAwayName.textContent = ac.name;
    el.ftHomeForm.textContent = form.name.toUpperCase();
    el.ftAwayForm.textContent = `AI · ${diff.label.toUpperCase()}`;
    el.ftScore.textContent = `${hScore} - ${aScore}`;

    const isCup = match.modeId === 'cup';
    const won = hScore > aScore;
    const draw = hScore === aScore;
    const isCupFinalWin = isCup && won && match.cupRound >= match.cupOpponents.length - 1;

    el.ftKicker.textContent = isCup
      ? `FULL TIME · ${match.cupStageLabel()}${match.half === 3 ? ' (GOLDEN GOAL)' : ''}`
      : 'FULL TIME · FINAL WHISTLE';

    el.ftVerdict.classList.remove('is-draw', 'is-loss');
    if (isCupFinalWin) {
      el.ftVerdict.textContent = 'APEX CUP CHAMPIONS';
    } else if (won) {
      el.ftVerdict.textContent = `${hc.code} VICTORY`;
    } else if (draw) {
      el.ftVerdict.textContent = 'MATCH DRAWN';
      el.ftVerdict.classList.add('is-draw');
    } else {
      el.ftVerdict.textContent = `${ac.code} WIN`;
      el.ftVerdict.classList.add('is-loss');
    }

    buildStatBars(el.ftStats, buildTelemetryRows());

    const motm = match.pickManOfTheMatch(players);
    el.ftTopSpeed.textContent = `${match.stats.topShotKmh || 0} KM/H`;
    el.ftMotm.textContent = `#${motm.num} ${motm.name}`;
    el.ftAvgStam.textContent = `${match.averageStamina(players, 'home')}%`;

    renderShotMapCanvas();

    el.ftGoalLog.textContent = '';
    if (match.goalLog.length === 0) {
      const li = document.createElement('li');
      li.className = 'empty-log';
      li.textContent = 'Goalless defensive battle (0 - 0)';
      el.ftGoalLog.append(li);
    } else {
      for (const g of match.goalLog) {
        const li = document.createElement('li');
        li.style.borderLeftColor = g.clubColor === '#f8fafc' ? '#10b981' : g.clubColor;
        const left = document.createElement('span');
        left.textContent = `${g.minute}' · ${g.clubCode} #${g.num} ${g.scorerName}`;
        const right = document.createElement('span');
        right.textContent = `${g.speedKmh} KM/H (${g.scoreline})`;
        right.style.color = '#ffd15c';
        li.append(left, right);
        el.ftGoalLog.append(li);
      }
    }

    const canAdvanceCup = isCup && won && match.cupRound < match.cupOpponents.length - 1;
    el.btnNextCup.classList.toggle('hidden', !canAdvanceCup);
    el.btnRematch.textContent = canAdvanceCup ? 'REPLAY ROUND' : 'PLAY AGAIN';
  }

  function showHalfTimeReport() {
    el.htHomeName.textContent = match.homeClub.name;
    el.htAwayName.textContent = match.awayClub.name;
    el.htScore.textContent = `${match.score.home} - ${match.score.away}`;
    buildStatBars(el.htStats, buildTelemetryRows());
  }

  function showGoalBanner(goalEntry) {
    if (!goalEntry) {
      el.goalBanner.classList.add('hidden');
      return;
    }
    el.goalAccent.style.background = goalEntry.clubColor === '#f8fafc' ? '#10b981' : goalEntry.clubColor;
    el.goalScorer.textContent = `#${goalEntry.num} ${goalEntry.scorerName}`;
    el.goalDetail.textContent = `${goalEntry.clubName} · ${goalEntry.minute}' · ${goalEntry.speedKmh} KM/H ${goalEntry.tag}`;
    el.goalScore.textContent = goalEntry.scoreline;
    el.goalBanner.classList.remove('hidden');
  }

  function setEventPill(text, color = '#f5b82e') {
    if (!text) {
      el.eventPill.classList.add('hidden');
      return;
    }
    el.eventText.textContent = text;
    el.eventDot.style.background = color;
    el.eventPill.style.borderLeftColor = color;
    el.eventPill.classList.remove('hidden');
  }

  function syncPhaseVisibility(players) {
    const ph = match.phase;
    el.titleOverlay.classList.toggle('hidden', ph !== 'title');
    el.halftimeOverlay.classList.toggle('hidden', ph !== 'halftime');
    el.pauseOverlay.classList.toggle('hidden', ph !== 'paused');
    el.fulltimeOverlay.classList.toggle('hidden', ph !== 'fulltime');

    const hideLiveHud = ph === 'title';
    el.scorebug.classList.toggle('hidden', hideLiveHud);
    el.toolbar.classList.toggle('hidden', hideLiveHud);
    el.bottomHud.classList.toggle('hidden', ph === 'title' || ph === 'fulltime' || ph === 'halftime');

    if (ph !== 'goal') el.goalBanner.classList.add('hidden');
    if (ph === 'halftime') showHalfTimeReport();
    if (ph === 'fulltime') showFullTimeReport(players);
    if (ph === 'paused') el.pauseMatchup.textContent = `${match.homeClub.name} vs ${match.awayClub.name}`;
  }

  function updateLiveHud(controlled, input, soundEnabled) {
    el.bugComp.textContent = match.competitionBadgeText();
    el.bugHomeScore.textContent = String(match.score.home);
    el.bugAwayScore.textContent = String(match.score.away);
    el.bugHalf.textContent = match.half === 1 ? '1ST' : match.half === 2 ? '2ND' : 'ET';
    el.bugTime.textContent = match.formatClock();

    const m = MENTALITIES[match.mentalityId] ?? MENTALITIES.balanced;
    el.bugTactic.textContent = m.code;
    el.bugTactic.classList.toggle('is-press', m.id === 'press');
    el.bugTactic.classList.toggle('is-def', m.id === 'defensive');

    for (const b of el.tacticBtns) {
      const isAct = b.dataset.mentality === match.mentalityId;
      b.classList.toggle('is-active', isAct);
      b.setAttribute('aria-pressed', String(isAct));
    }

    el.btnCamera.textContent = match.cameraMode === 'full' ? 'FULL' : 'TV CAM';
    el.btnSound.textContent = soundEnabled ? 'SFX ON' : 'MUTED';

    if (controlled) {
      el.hudPlayerNum.textContent = String(controlled.num);
      el.hudPlayerName.textContent = controlled.name;
      el.hudPlayerRole.textContent = controlled.role;
      const st = clamp(controlled.stamina, 0, 100);
      el.hudStaminaFill.style.width = `${st.toFixed(1)}%`;
      el.hudStaminaFill.style.background = st > 50 ? '#22c55e' : st > 25 ? '#f59e0b' : '#ef4444';
    }

    const charging = input.shotCharging;
    el.shotMeterWrap.classList.toggle('is-charging', charging);
    const pct = Math.round(clamp(input.shotCharge, 0, 1) * 100);
    el.hudShotFill.style.width = `${pct}%`;
    el.hudShotLabel.textContent = charging ? `POWER ${pct}%` : 'POWER';
    const curlAmt = Math.round(clamp(input.shotCurl, -1, 1) * 100);
    el.hudCurlLabel.textContent =
      Math.abs(curlAmt) < 8 ? 'CURL 0' : curlAmt > 0 ? `CURL R${curlAmt}` : `CURL L${Math.abs(curlAmt)}`;
  }

  // Bind all interactive controls
  for (const b of el.modeBtns) {
    b.addEventListener('click', () => {
      handlers.onSelectMode(b.dataset.mode);
      for (const x of el.modeBtns) {
        const active = x === b;
        x.classList.toggle('is-active', active);
        x.setAttribute('aria-selected', String(active));
      }
      renderClubPickers();
      syncThemeColors();
    });
  }

  for (const b of el.diffBtns) {
    b.setAttribute('aria-pressed', String(b.classList.contains('is-active')));
    b.addEventListener('click', () => {
      handlers.onSelectDifficulty(b.dataset.diff);
      for (const x of el.diffBtns) {
        const active = x === b;
        x.classList.toggle('is-active', active);
        x.setAttribute('aria-pressed', String(active));
      }
    });
  }

  for (const b of el.tacticBtns) {
    b.addEventListener('click', () => handlers.onSelectMentality(b.dataset.mentality));
  }

  el.btnKickoff.addEventListener('click', () => handlers.onKickoff());
  el.btnSecondHalf.addEventListener('click', () => handlers.onStartSecondHalf());
  el.btnCamera.addEventListener('click', () => handlers.onToggleCamera());
  el.btnSound.addEventListener('click', () => handlers.onToggleSound());
  el.btnPause.addEventListener('click', () => handlers.onTogglePause());
  el.btnResume.addEventListener('click', () => handlers.onTogglePause());
  el.btnRestart.addEventListener('click', () => handlers.onRestart());
  el.btnToTitle.addEventListener('click', () => handlers.onReturnTitle());
  el.btnRematch.addEventListener('click', () => handlers.onRestart());
  el.btnNextCup.addEventListener('click', () => handlers.onNextCupRound());
  el.btnFtTitle.addEventListener('click', () => handlers.onReturnTitle());

  renderClubPickers();
  renderFormationPicker();
  syncThemeColors();

  return {
    renderClubPickers,
    renderFormationPicker,
    syncThemeColors,
    syncPhaseVisibility,
    updateLiveHud,
    showGoalBanner,
    setEventPill,
  };
}
