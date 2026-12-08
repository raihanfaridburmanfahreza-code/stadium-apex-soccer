// DOM broadcast UI controller: scorebug with live xG, commentary ticker, 8-club/atmosphere picker, penalty board & deluxe FT report.

import { CLUBS, DIFFICULTIES, FORMATIONS, MENTALITIES } from './config.js';
import { clamp } from './rng.js';
import { formatXg } from './xgModel.js';

export function createUiController(match, handlers) {
  const $ = (id) => document.getElementById(id);
  const el = {
    root: document.documentElement,
    scorebug: $('scorebug'),
    bugComp: $('bug-competition'),
    bugHomeStripe: $('bug-home-stripe'),
    bugAwayStripe: $('bug-away-stripe'),
    bugHomeCode: $('bug-home-code'),
    bugAwayCode: $('bug-away-code'),
    bugHomeScore: $('bug-home-score'),
    bugAwayScore: $('bug-away-score'),
    bugHalf: $('bug-half'),
    bugTime: $('bug-time'),
    bugXgVal: $('bug-xg-val'),
    bugTactic: $('bug-tactic'),
    ticker: $('commentary-ticker'),
    tickerTag: $('ticker-tag'),
    tickerText: $('ticker-text'),
    toolbar: $('hud-toolbar'),
    btnCamera: $('btn-camera'),
    btnSound: $('btn-sound'),
    btnPause: $('btn-pause'),
    tacticBtns: [...document.querySelectorAll('[data-mentality]')],
    penHud: $('penalty-hud'),
    penHomeCode: $('pen-home-code'),
    penAwayCode: $('pen-away-code'),
    penHomePips: $('pen-home-pips'),
    penAwayPips: $('pen-away-pips'),
    penScore: $('pen-score'),
    penPrompt: $('pen-prompt'),
    goalBanner: $('goal-banner'),
    goalAccent: $('goal-banner-accent'),
    goalScorer: $('goal-banner-scorer'),
    goalDetail: $('goal-banner-detail'),
    goalScore: $('goal-banner-score'),
    bottomHud: $('bottom-hud'),
    hudPlayerNum: $('hud-player-num'),
    hudPlayerName: $('hud-player-name'),
    hudPlayerRole: $('hud-player-role'),
    hudStaminaFill: $('hud-stamina-fill'),
    shotMeterWrap: $('shot-meter-wrap'),
    hudShotLabel: $('hud-shot-label'),
    hudCurlLabel: $('hud-curl-label'),
    hudShotFill: $('hud-shot-fill'),
    titleOverlay: $('title-overlay'),
    homeClubList: $('home-club-list'),
    awayClubList: $('away-club-list'),
    formationList: $('formation-list'),
    modeBtns: [...document.querySelectorAll('[data-mode]')],
    atmBtns: [...document.querySelectorAll('[data-atm]')],
    diffBtns: [...document.querySelectorAll('[data-diff]')],
    btnKickoff: $('btn-kickoff'),
    halftimeOverlay: $('halftime-overlay'),
    htHomeName: $('ht-home-name'),
    htAwayName: $('ht-away-name'),
    htScore: $('ht-score'),
    htStats: $('ht-stats'),
    btnSecondHalf: $('btn-second-half'),
    pauseOverlay: $('pause-overlay'),
    pauseMatchup: $('pause-matchup'),
    btnResume: $('btn-resume'),
    btnRestart: $('btn-restart'),
    btnToTitle: $('btn-to-title'),
    fulltimeOverlay: $('fulltime-overlay'),
    ftKicker: $('ft-kicker'),
    ftVerdict: $('ft-verdict'),
    ftHomeCrest: $('ft-home-crest'),
    ftAwayCrest: $('ft-away-crest'),
    ftHomeName: $('ft-home-name'),
    ftAwayName: $('ft-away-name'),
    ftHomeForm: $('ft-home-form'),
    ftAwayForm: $('ft-away-form'),
    ftScore: $('ft-score'),
    ftPenNote: $('ft-pen-note'),
    ftQuote: $('ft-quote'),
    ftStats: $('ft-stats'),
    ftTopSpeed: $('ft-top-speed'),
    ftMotm: $('ft-motm'),
    ftAvgStam: $('ft-avg-stam'),
    shotmapCanvas: $('shotmap-canvas'),
    ftGoalLog: $('ft-goal-log'),
    btnNextCup: $('btn-next-cup'),
    btnPenalties: $('btn-penalties'),
    btnRematch: $('btn-rematch'),
    btnFtTitle: $('btn-ft-title'),
  };

  function clubSwatchStyle(c) {
    if (c.pattern === 'band' || c.pattern === 'hoops') return `linear-gradient(180deg, ${c.primary} 30%, ${c.secondary} 30%, ${c.secondary} 62%, ${c.primary} 62%)`;
    if (c.pattern === 'sash') return `linear-gradient(135deg, ${c.primary} 38%, ${c.secondary} 38%, ${c.secondary} 62%, ${c.primary} 62%)`;
    if (c.pattern === 'stripes') return `repeating-linear-gradient(90deg, ${c.primary} 0 5px, ${c.secondary} 5px 10px)`;
    if (c.pattern === 'halves') return `linear-gradient(90deg, ${c.primary} 50%, ${c.secondary} 50%)`;
    return `linear-gradient(160deg, ${c.primary} 45%, ${c.secondary} 45%, ${c.secondary} 68%, ${c.primary} 68%)`;
  }

  function makeSwatchTag(code) {
    const t = document.createElement('span');
    t.className = 'swatch-tag';
    t.textContent = code;
    return t;
  }

  function renderClubPickers() {
    el.homeClubList.textContent = '';
    el.awayClubList.textContent = '';
    for (const side of ['home', 'away']) {
      const box = side === 'home' ? el.homeClubList : el.awayClubList;
      const sel = side === 'home' ? match.homeClubId : match.awayClubId;
      for (const club of CLUBS) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `club-card${club.id === sel ? ' is-selected' : ''}`;
        btn.setAttribute('role', 'radio');
        btn.setAttribute('aria-checked', String(club.id === sel));

        const sw = document.createElement('span');
        sw.className = 'club-swatch';
        sw.style.background = clubSwatchStyle(club);
        sw.append(makeSwatchTag(club.code));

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
        box.append(btn);
      }
    }
  }

  function renderFormationPicker() {
    el.formationList.textContent = '';
    for (const f of Object.values(FORMATIONS)) {
      const btn = document.createElement('button');
      btn.type = 'button';
      const active = f.id === match.homeFormationId;
      btn.className = `pick-btn${active ? ' is-active' : ''}`;
      btn.setAttribute('aria-pressed', String(active));
      btn.textContent = f.name;
      btn.addEventListener('click', () => {
        handlers.onSelectFormation(f.id);
        renderFormationPicker();
      });
      el.formationList.append(btn);
    }
  }

  function syncThemeColors() {
    const hc = match.homeClub;
    const ac = match.awayClub;
    const hUi = hc.primary === '#f8fafc' ? hc.secondary : hc.primary;
    const aUi = ac.primary === '#f8fafc' ? ac.secondary : ac.primary;
    el.root.style.setProperty('--home-color', hUi);
    el.root.style.setProperty('--away-color', aUi);
    el.bugHomeStripe.style.background = hUi;
    el.bugAwayStripe.style.background = aUi;
    el.bugHomeCode.textContent = hc.code;
    el.bugAwayCode.textContent = ac.code;
  }

  function buildStatBars(container, rows) {
    container.textContent = '';
    for (const r of rows) {
      const total = r.homeNum + r.awayNum;
      let hp = 50; let ap = 50;
      if (total > 0) {
        if (r.homeNum === 0) { hp = 0; ap = 100; }
        else if (r.awayNum === 0) { hp = 100; ap = 0; }
        else { hp = clamp((r.homeNum / total) * 100, 4, 96); ap = 100 - hp; }
      }
      const row = document.createElement('div');
      row.className = 'stat-row';
      const head = document.createElement('div');
      head.className = 'stat-head';
      const s1 = document.createElement('span'); s1.textContent = r.homeText;
      const sl = document.createElement('span'); sl.className = 'stat-label'; sl.textContent = r.label;
      const s2 = document.createElement('span'); s2.textContent = r.awayText;
      head.append(s1, sl, s2);

      const track = document.createElement('div');
      track.className = 'stat-track';
      if (hp === 0 || ap === 0) track.style.gap = '0px';
      const bh = document.createElement('div'); bh.className = 'stat-home'; bh.style.width = `${hp}%`;
      const ba = document.createElement('div'); ba.className = 'stat-away'; ba.style.width = `${ap}%`;
      track.append(bh, ba);
      row.append(head, track);
      container.append(row);
    }
  }

  function telemetryRows() {
    const poss = match.possessionPct();
    const hpa = match.passAccuracyPct('home');
    const apa = match.passAccuracyPct('away');
    return [
      { label: 'EXPECTED GOALS (xG)', homeNum: match.stats.xg.home, awayNum: match.stats.xg.away, homeText: formatXg(match.stats.xg.home), awayText: formatXg(match.stats.xg.away) },
      { label: 'POSSESSION', homeNum: poss.home, awayNum: poss.away, homeText: `${poss.home}%`, awayText: `${poss.away}%` },
      { label: 'SHOTS (ON TARGET)', homeNum: match.stats.shots.home, awayNum: match.stats.shots.away, homeText: `${match.stats.shots.home} (${match.stats.shotsOnTarget.home})`, awayText: `${match.stats.shots.away} (${match.stats.shotsOnTarget.away})` },
      { label: 'PASS ACCURACY', homeNum: hpa, awayNum: apa, homeText: `${hpa}%`, awayText: `${apa}%` },
      { label: 'TACKLES WON', homeNum: match.stats.tacklesWon.home, awayNum: match.stats.tacklesWon.away, homeText: String(match.stats.tacklesWon.home), awayText: String(match.stats.tacklesWon.away) },
      { label: 'KEEPER SAVES', homeNum: match.stats.saves.home, awayNum: match.stats.saves.away, homeText: String(match.stats.saves.home), awayText: String(match.stats.saves.away) },
    ];
  }

  function renderShotMapCanvas() {
    const canvas = el.shotmapCanvas;
    const ctx = canvas.getContext('2d');
    const w = canvas.width; const h = canvas.height; const pad = 11;
    const pw = w - pad * 2; const ph = h - pad * 2;

    ctx.fillStyle = '#0f391d';
    ctx.fillRect(0, 0, w, h);
    const sw = pw / 8;
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#196131' : '#22783e';
      ctx.fillRect(pad + i * sw, pad, sw + 0.5, ph);
    }

    ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
    ctx.lineWidth = 1.3;
    ctx.strokeRect(pad, pad, pw, ph);
    ctx.beginPath(); ctx.moveTo(w * 0.5, pad); ctx.lineTo(w * 0.5, pad + ph); ctx.stroke();
    ctx.beginPath(); ctx.arc(w * 0.5, h * 0.5, 22, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeRect(pad, h * 0.5 - 44, 46, 88);
    ctx.strokeRect(pad + pw - 46, h * 0.5 - 44, 46, 88);
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(pad - 5, h * 0.5 - 19, 5, 38);
    ctx.fillRect(pad + pw, h * 0.5 - 19, 5, 38);

    // High-contrast direction pills
    ctx.font = '800 9.5px Bahnschrift, "Segoe UI", sans-serif';
    ctx.fillStyle = 'rgba(7, 12, 22, 0.82)';
    ctx.fillRect(pad + 5, pad + 4, 84, 15);
    ctx.fillRect(pad + pw - 89, pad + 4, 84, 15);
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'left'; ctx.fillText(`${match.homeClub.code} ATK >>`, pad + 10, pad + 14.5);
    ctx.textAlign = 'right'; ctx.fillText(`<< ${match.awayClub.code} ATK`, pad + pw - 10, pad + 14.5);

    for (const s of match.shotLog) {
      const sx = pad + clamp(s.nx, 0.04, 0.96) * pw;
      const sy = pad + clamp(s.ny, 0.07, 0.93) * ph;
      const gx = s.team === 'home' ? pad + pw : pad;
      const gy = h * 0.5;
      const xgVal = s.xg ?? 0.14;
      const rad = clamp(3.4 + xgVal * 11.5, 3.6, 9.2);

      if (s.outcome === 'goal') {
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.82)';
        ctx.lineWidth = 2.0;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(gx, gy); ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(sx, sy, s.outcome === 'goal' ? Math.max(6.2, rad) : rad, 0, Math.PI * 2);
      ctx.fillStyle = s.outcome === 'goal' ? '#fbbf24' : s.outcome === 'save' ? '#38bdf8' : '#cbd5e1';
      ctx.fill();
      ctx.strokeStyle = s.outcome === 'goal' ? '#ffffff' : (s.team === 'home' ? '#7f1d1d' : '#1e3a8a');
      ctx.lineWidth = s.outcome === 'goal' ? 2 : 1.3;
      ctx.stroke();
    }
  }

  function showFullTimeReport(players) {
    const hc = match.homeClub; const ac = match.awayClub;
    const hs = match.score.home; const as = match.score.away;
    const form = FORMATIONS[match.homeFormationId] ?? FORMATIONS.control;
    const diff = DIFFICULTIES[match.difficultyId] ?? DIFFICULTIES.pro;

    el.ftHomeCrest.textContent = ''; el.ftHomeCrest.append(makeSwatchTag(hc.code));
    el.ftAwayCrest.textContent = ''; el.ftAwayCrest.append(makeSwatchTag(ac.code));
    el.ftHomeCrest.style.background = clubSwatchStyle(hc);
    el.ftAwayCrest.style.background = clubSwatchStyle(ac);

    el.ftHomeName.textContent = hc.name;
    el.ftAwayName.textContent = ac.name;
    el.ftHomeForm.textContent = `${form.name.toUpperCase()} · xG ${formatXg(match.stats.xg.home)}`;
    el.ftAwayForm.textContent = `xG ${formatXg(match.stats.xg.away)} · AI ${diff.label.toUpperCase()}`;
    el.ftScore.textContent = `${hs} - ${as}`;

    if (match.penaltyScore) {
      el.ftPenNote.textContent = `PENS ${match.penaltyScore.home} - ${match.penaltyScore.away}`;
      el.ftPenNote.classList.remove('hidden');
    } else {
      el.ftPenNote.classList.add('hidden');
    }

    const won = match.penaltyScore ? match.penaltyScore.home > match.penaltyScore.away : hs > as;
    const draw = !match.penaltyScore && hs === as;
    const isCup = match.modeId === 'cup';
    const isFinalWin = isCup && won && match.cupRound >= match.cupOpponents.length - 1;

    el.ftKicker.textContent = match.modeId === 'penalties'
      ? 'FULL TIME · PENALTY SHOOTOUT'
      : isCup
        ? `FULL TIME · ${match.cupStageLabel()}${match.penaltyScore ? ' (PENS)' : match.half === 3 ? ' (GOLDEN GOAL)' : ''}`
        : 'FULL TIME · FINAL WHISTLE';

    el.ftVerdict.classList.remove('is-draw', 'is-loss');
    if (isFinalWin) el.ftVerdict.textContent = 'APEX CUP CHAMPIONS';
    else if (won) el.ftVerdict.textContent = `${hc.code} VICTORY`;
    else if (draw) { el.ftVerdict.textContent = 'MATCH DRAWN'; el.ftVerdict.classList.add('is-draw'); }
    else { el.ftVerdict.textContent = `${ac.code} WIN`; el.ftVerdict.classList.add('is-loss'); }

    el.ftQuote.textContent = `LIVE DESK: "${match.closingQuote || 'A fierce floodlit battle settled by passing triangles, stamina control, and clinical curved finishing.'}"`;

    buildStatBars(el.ftStats, telemetryRows());
    const motm = match.pickManOfTheMatch(players);
    el.ftTopSpeed.textContent = `${match.stats.topShotKmh || 0} KM/H`;
    el.ftMotm.textContent = `#${motm.num} ${motm.name}`;
    el.ftAvgStam.textContent = `${match.averageStamina(players, 'home')}%`;
    renderShotMapCanvas();

    el.ftGoalLog.textContent = '';
    if (match.goalLog.length === 0) {
      const li = document.createElement('li');
      li.className = 'empty-log';
      li.textContent = match.penaltyScore
        ? `Decided on penalties (${match.penaltyScore.home} - ${match.penaltyScore.away})`
        : 'Goalless defensive battle (0 - 0)';
      el.ftGoalLog.append(li);
    } else {
      for (const g of match.goalLog) {
        const li = document.createElement('li');
        li.style.borderLeftColor = g.clubColor === '#f8fafc' ? '#10b981' : g.clubColor;
        const left = document.createElement('span');
        left.textContent = `${g.minute}' · ${g.clubCode} #${g.num} ${g.scorerName}`;
        const right = document.createElement('span');
        right.textContent = `${g.speedKmh} KM/H · ${formatXg(g.xg)} xG (${g.scoreline})`;
        right.style.color = '#ffd15c';
        li.append(left, right);
        el.ftGoalLog.append(li);
      }
    }

    const canAdvance = isCup && won && match.cupRound < match.cupOpponents.length - 1;
    el.btnNextCup.classList.toggle('hidden', !canAdvance);
    el.btnRematch.textContent = canAdvance ? 'REPLAY ROUND' : 'PLAY AGAIN';
    el.btnRematch.classList.toggle('cta-kickoff', !canAdvance);
    el.btnRematch.classList.toggle('btn-secondary', canAdvance);
  }

  function showGoalBanner(entry) {
    if (!entry) { el.goalBanner.classList.add('hidden'); return; }
    el.goalAccent.style.background = entry.clubColor === '#f8fafc' ? '#10b981' : entry.clubColor;
    el.goalScorer.textContent = `#${entry.num} ${entry.scorerName}`;
    el.goalDetail.textContent = `${entry.clubName} · ${entry.minute}' · ${entry.speedKmh} KM/H · ${formatXg(entry.xg)} xG ${entry.tag}`;
    el.goalScore.textContent = entry.scoreline;
    el.goalBanner.classList.remove('hidden');
  }

  function updatePenaltyBoard(shootout) {
    if (!shootout?.active || match.phase !== 'penalty') {
      el.penHud.classList.add('hidden');
      return;
    }
    el.penHud.classList.remove('hidden');
    el.penHomeCode.textContent = match.homeClub.code;
    el.penAwayCode.textContent = match.awayClub.code;
    el.penScore.textContent = `${shootout.score.home} - ${shootout.score.away}`;

    for (const [team, node] of [['home', el.penHomePips], ['away', el.penAwayPips]]) {
      node.textContent = '';
      for (const st of shootout.summaryPips(team)) {
        const pip = document.createElement('span');
        pip.className = `pen-pip${st === 'goal' ? ' is-goal' : st === 'save' || st === 'miss' ? ' is-miss' : ''}`;
        node.append(pip);
      }
    }

    if (shootout.stage === 'result') {
      el.penPrompt.textContent = shootout.lastOutcome === 'goal' ? 'GOAL FROM THE SPOT!' : shootout.lastOutcome === 'save' ? 'SAVED BY THE KEEPER!' : 'OFF TARGET!';
    } else if (shootout.turnTeam === 'home') {
      el.penPrompt.textContent = 'YOUR KICK: AIM WITH MOUSE / W-S, HOLD LMB OR J TO STRIKE';
    } else {
      el.penPrompt.textContent = 'YOUR SAVE: AIM KEEPER DIVE WITH MOUSE / W-S, PRESS SPACE OR CLICK';
    }
  }

  function syncPhaseVisibility(players) {
    const ph = match.phase;
    el.titleOverlay.classList.toggle('hidden', ph !== 'title');
    el.halftimeOverlay.classList.toggle('hidden', ph !== 'halftime');
    el.pauseOverlay.classList.toggle('hidden', ph !== 'paused');
    el.fulltimeOverlay.classList.toggle('hidden', ph !== 'fulltime');

    const hideTop = ph === 'title';
    el.scorebug.classList.toggle('hidden', hideTop);
    el.ticker.classList.toggle('hidden', hideTop);
    el.toolbar.classList.toggle('hidden', hideTop);
    el.bottomHud.classList.toggle('hidden', ph === 'title' || ph === 'fulltime' || ph === 'halftime');
    el.penHud.classList.toggle('hidden', ph !== 'penalty');

    if (ph !== 'goal') el.goalBanner.classList.add('hidden');
    if (ph === 'halftime') {
      el.htHomeName.textContent = match.homeClub.name;
      el.htAwayName.textContent = match.awayClub.name;
      el.htScore.textContent = `${match.score.home} - ${match.score.away}`;
      buildStatBars(el.htStats, telemetryRows());
    }
    if (ph === 'fulltime') showFullTimeReport(players);
    if (ph === 'paused') el.pauseMatchup.textContent = `${match.homeClub.name} vs ${match.awayClub.name}`;
  }

  function updateLiveHud(controlled, input, soundEnabled, commentary, shootout) {
    el.bugComp.textContent = match.competitionBadgeText();
    el.bugHomeScore.textContent = String(match.score.home);
    el.bugAwayScore.textContent = String(match.score.away);
    el.bugHalf.textContent = match.phase === 'penalty' ? 'PEN' : match.half === 1 ? '1ST' : match.half === 2 ? '2ND' : 'ET';
    el.bugTime.textContent = match.formatClock();
    el.bugXgVal.textContent = `${formatXg(match.stats.xg.home)}-${formatXg(match.stats.xg.away)}`;

    const m = MENTALITIES[match.mentalityId] ?? MENTALITIES.balanced;
    el.bugTactic.textContent = m.code;
    el.bugTactic.classList.toggle('is-press', m.id === 'press');
    el.bugTactic.classList.toggle('is-def', m.id === 'defensive');

    el.tickerTag.textContent = commentary.tag;
    el.tickerTag.style.color = commentary.accent;
    el.ticker.style.borderBottomColor = commentary.accent;
    el.tickerText.textContent = commentary.current;

    for (const b of el.tacticBtns) {
      const a = b.dataset.mentality === match.mentalityId;
      b.classList.toggle('is-active', a);
      b.setAttribute('aria-pressed', String(a));
    }
    el.btnCamera.textContent = match.cameraMode === 'full' ? 'FULL' : 'TV';
    el.btnSound.textContent = soundEnabled ? 'SFX' : 'MUTE';

    if (controlled) {
      el.hudPlayerNum.textContent = String(controlled.num);
      el.hudPlayerName.textContent = controlled.name;
      el.hudPlayerRole.textContent = controlled.role;
      const st = clamp(controlled.stamina, 0, 100);
      el.hudStaminaFill.style.width = `${st.toFixed(1)}%`;
      el.hudStaminaFill.style.background = st > 56 ? '#22c55e' : st > 31 ? '#f59e0b' : '#ef4444';
    }

    const charging = input.shotCharging;
    el.shotMeterWrap.classList.toggle('is-charging', charging);
    const pct = Math.round(clamp(input.shotCharge, 0, 1) * 100);
    el.hudShotFill.style.width = `${pct}%`;
    el.hudShotLabel.textContent = charging ? `POWER ${pct}%` : 'POWER';
    const curl = Math.round(clamp(input.shotCurl, -1, 1) * 100);
    el.hudCurlLabel.textContent = Math.abs(curl) < 8 ? 'CURL 0' : curl > 0 ? `CURL R${curl}` : `CURL L${Math.abs(curl)}`;

    updatePenaltyBoard(shootout);
  }

  for (const b of el.modeBtns) {
    b.addEventListener('click', () => {
      handlers.onSelectMode(b.dataset.mode);
      for (const x of el.modeBtns) {
        const a = x === b;
        x.classList.toggle('is-active', a);
        x.setAttribute('aria-selected', String(a));
      }
      el.btnKickoff.textContent = b.dataset.mode === 'penalties' ? 'START PENALTIES' : 'KICK OFF MATCH';
      renderClubPickers();
      syncThemeColors();
    });
  }

  for (const b of el.atmBtns) {
    b.addEventListener('click', () => {
      handlers.onSelectAtmosphere(b.dataset.atm);
      for (const x of el.atmBtns) {
        const a = x === b;
        x.classList.toggle('is-active', a);
        x.setAttribute('aria-pressed', String(a));
      }
    });
  }

  for (const b of el.diffBtns) {
    b.addEventListener('click', () => {
      handlers.onSelectDifficulty(b.dataset.diff);
      for (const x of el.diffBtns) {
        const a = x === b;
        x.classList.toggle('is-active', a);
        x.setAttribute('aria-pressed', String(a));
      }
    });
  }

  for (const b of el.tacticBtns) b.addEventListener('click', () => handlers.onSelectMentality(b.dataset.mentality));
  el.btnKickoff.addEventListener('click', () => handlers.onKickoff());
  el.btnSecondHalf.addEventListener('click', () => handlers.onStartSecondHalf());
  el.btnCamera.addEventListener('click', () => handlers.onToggleCamera());
  el.btnSound.addEventListener('click', () => handlers.onToggleSound());
  el.btnPause.addEventListener('click', () => handlers.onTogglePause());
  el.btnResume.addEventListener('click', () => handlers.onTogglePause());
  el.btnRestart.addEventListener('click', () => handlers.onRestart());
  el.btnToTitle.addEventListener('click', () => handlers.onReturnTitle());
  el.btnPenalties.addEventListener('click', () => handlers.onStartPenalties());
  el.btnRematch.addEventListener('click', () => handlers.onRestart());
  el.btnNextCup.addEventListener('click', () => handlers.onNextCupRound());
  el.btnFtTitle.addEventListener('click', () => handlers.onReturnTitle());

  renderClubPickers();
  renderFormationPicker();
  syncThemeColors();

  return { renderClubPickers, renderFormationPicker, syncThemeColors, syncPhaseVisibility, updateLiveHud, showGoalBanner };
}
