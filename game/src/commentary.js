// 72-line dynamic live TV broadcast commentary engine for kickoffs, build-up, curl shots, saves, tackles, goals, penalties & FT.

export const COMMENTARY_BANK = {
  kickoff: [
    'Under the bright floodlights, {home} vs {away} is officially underway!',
    'First whistle rings out across Stadium Apex: {home} open possession.',
    'Electric night atmosphere here: both sides set in crisp tactical shapes.',
    'And we are off! Can {home} carve open {away} through the half-spaces?',
    'A roaring sellout crowd greets kickoff between {home} and {away}.',
    'Match tempo lifts right from the center circle: eyes on {home}.',
  ],
  secondHalf: [
    'Sides swapped! Second half gets rolling with {home} {hs} - {as} {away}.',
    'Forty-five virtual minutes left to decide this night classic!',
    'Fresh legs out of the tunnel as {away} get the second half moving.',
    'Tactical adjustments in play: every pass carries extra weight now.',
    'The floodlights gleam as the decisive second period begins.',
  ],
  pass: [
    'Crisp triangle play from {player}, keeping {away} chasing shadows.',
    '{player} zips a sharp ground pass into the pocket of space.',
    'Composed possession by {club}: shaping the move with patience.',
    'Tidy one-touch link-up from #{num} {player} to beat the first press.',
    '{player} switches the angle cleanly to stretch the defensive block.',
    'Smart ball circulation from {club}: conserving stamina on the ball.',
  ],
  lob: [
    'Clever lofted through-ball from {player} over the high line!',
    'Vision from #{num} {player}! Floating an aerial pass into the channel.',
    'Give-and-go lob by {player}: sprinting forward immediately for the return!',
    'Sublime chipped pass splits the back line right down the middle!',
    '{player} lifts it delicately over the sliding defender into stride.',
    'Delightful arc on that through-ball: inviting a sprint into the box!',
  ],
  shot: [
    '{player} unleashes a venomous {kmh} km/h strike ({xg} xG)!',
    'Rising drive from #{num} {player}: {kmh} km/h off the laces!',
    'Hit with real venom! {player} tests the keeper from {xg} xG.',
    'Bold crack from {player} at {kmh} km/h: the crowd leaps up!',
    'Sweet connection from #{num} {player}, fizzing toward the frame!',
    'Thunderbolt strike clocked at {kmh} km/h ({xg} xG) by {player}!',
  ],
  curlShot: [
    '{player} bends a ferocious {kmh} km/h curler toward the top corner ({xg} xG)!',
    'Whipped Magnus swerve from #{num} {player}! {kmh} km/h dipping late!',
    'Audacious finesse curl by {player}: bending right around the defender!',
    'Oh, the shape on that {kmh} km/h strike from {player} ({xg} xG)!',
    'Pure technique from #{num} {player}, curling it high past the near post!',
    'Banana strike at {kmh} km/h! {player} goes hunting for the top bins!',
  ],
  save: [
    'Sensational full-stretch stop by {keeper} to deny the opener!',
    'Fingertip heroics! {keeper} flies across goal and claws it clear!',
    'What reflexes from {keeper}! Outstretched gloves keep {club} alive!',
    'Brick wall in goal: {keeper} parries the screamer away from danger!',
    'Acrobatic dive by {keeper}! The traveling fans applaud that save.',
    '{keeper} reads the flight early and produces a world-class stop!',
  ],
  post: [
    'CLANG! Off the woodwork! Inches away from a wonder goal!',
    'The frame of the goal shudders! A collective gasp around all four stands!',
    'Sparks fly off the upright: the keeper was completely beaten!',
    'Rattles the crossbar! Agonizingly close for {club}!',
    'Denied by the paint on the post! Pure night-match drama!',
  ],
  tackle: [
    'Crunching slide tackle by {player}! Wins the ball cleanly on the turf.',
    'Timed to perfection: #{num} {player} strips possession with authority.',
    'Relentless press pays off as {player} steps in to recover the ball!',
    'Textbook defensive intervention from {player}, halting the break.',
    'Brave commitment on the slide from #{num} {player}: turf flying!',
    'Sharp anticipation by {player} to snuff out the attacking move.',
  ],
  goal: [
    'GOAL! #{num} {player} blasts a {kmh} km/h stunner into the roof of the net! ({xg} xG)',
    'UNSTOPPABLE! {player} ripples the spring net: Stadium Apex erupts! {hs}-{as}!',
    'TOP CORNER! {club} celebrate wildly after {player} fires home at {kmh} km/h!',
    'WHAT A FINISH! #{num} {player} bends it beyond the diving keeper in minute {min}!',
    'BEDLAM IN ALL FOUR STANDS! {player} makes it {hs} - {as} with a {kmh} km/h rocket!',
    'Clinical from {player}! Confetti rains down as {club} seize the moment!',
    'PURE MAGIC! A {kmh} km/h arrow from #{num} {player} sends the crowd airborne!',
    'SCENES! The net bulges and scarves wave across every tier: {club} score!',
  ],
  setpiece: [
    '{kind} awarded to {club}: players jockeying for position.',
    'Quick {kind} setup for {club} to maintain the attacking pressure.',
    '{club} prepare the {kind} as defenders lock onto their markers.',
    'Dangerous {kind} opportunity for {club} under the lights.',
  ],
  halftime: [
    'Half-time whistle: {home} {hs} - {as} {away} (xG {hxg} vs {axg}). Catch your breath!',
    'End of a fierce first half: {home} hold {poss}% possession so far.',
    'Teams head in at the break with {hs} - {as} on the glowing Jumbotron.',
    'Intriguing tactical duel at the interval: xG reads {hxg} to {axg}.',
  ],
  penalty: [
    'Nerves of steel from twelve yards! {player} steps up to the spot.',
    'Penalty shootout tension! All four stands hush before the whistle.',
    'CONVERTED! {player} buries the penalty kick past the diving keeper!',
    'SAVED FROM THE SPOT! Huge stop in the shootout by {keeper}!',
    'OFF TARGET! Heartbreak from twelve yards under the floodlights!',
    'SHOOTOUT COMPLETE! {club} hold their nerve to lift the victory!',
  ],
  fulltime: [
    'FULL TIME! {home} {hs} - {as} {away}: {winner} triumph on a classic night!',
    'Three blasts of the whistle! Final xG finishes {hxg} vs {axg}.',
    'All square at {hs} - {as} after an exhausting end-to-end battle!',
    'What a spectacle at Stadium Apex! Fans stay on their feet applauding.',
    'Final whistle confirms a statement win for {winner} ({hs} - {as})!',
    'Relentless passing, pressing & curve shooting decide a thrilling clash!',
  ],
};

export class BroadcastCommentary {
  constructor() {
    this.current = 'Welcome to Stadium Apex: pick your club, formation, and kick off under the floodlights.';
    this.tag = 'LIVE';
    this.accent = '#f5b82e';
    this.history = [];
    this.cooldown = 0;
    this.priority = 0;
    this.seq = 0;
  }

  reset() {
    this.cooldown = 0;
    this.priority = 0;
    this.history.length = 0;
    this.say('LIVE', 'Stadium Apex awaits kickoff under the night floodlights.', '#f5b82e', 0);
  }

  step(dt) {
    if (this.cooldown > 0) {
      this.cooldown = Math.max(0, this.cooldown - dt);
      if (this.cooldown <= 0) this.priority = 0;
    }
  }

  emit(category, vars = {}, priority = 2, minHold = 2.4, tag = 'LIVE', accent = '#f5b82e', fixedIndex = -1) {
    if (priority < this.priority && this.cooldown > 0) return this.current;
    const pool = COMMENTARY_BANK[category];
    if (!pool || pool.length === 0) return this.current;
    const idx = fixedIndex >= 0 ? fixedIndex % pool.length : (this.seq++ % pool.length);
    const template = pool[idx];
    const line = template.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? String(vars[k]) : ''));
    this.say(tag, line, accent, priority, minHold);
    return line;
  }

  say(tag, line, accent = '#f5b82e', priority = 1, minHold = 2.2) {
    this.tag = tag;
    this.current = line;
    this.accent = accent;
    this.priority = priority;
    this.cooldown = minHold;
    this.history.push({ tag, line });
    if (this.history.length > 24) this.history.shift();
  }
}
