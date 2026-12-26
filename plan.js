// Exercise library and the 52-week programme. No DOM code here, so it can be tested in Node.
(function (root) {
  // id, name, category, equipment, unit (r = reps, s = seconds), takes a weight?, how-to steps, why
  const E = [
    ['squat', 'Back squat', 'Strength', 'Barbell, rack', 'r', 1, ['Bar on upper back, feet about shoulder width.', 'Brace, sit down between your hips to at least parallel.', 'Drive up as fast as the weight allows.'], 'Builds the leg force every jump starts from.'],
    ['goblet', 'Goblet squat', 'Strength', 'Dumbbell or kettlebell', 'r', 1, ['Hold one weight against your chest.', 'Sit deep with heels down and elbows inside knees.', 'Stand tall without leaning forward.'], 'An easier swap for the back squat when your back or shoulders are tired.'],
    ['rdl', 'Romanian deadlift', 'Strength', 'Barbell or dumbbells', 'r', 1, ['Soft knees, weight close to your thighs.', 'Push hips back until hamstrings are tight.', 'Snap hips through to stand.'], 'Strengthens hamstrings and glutes for the final push off the floor.'],
    ['trapbar', 'Trap bar deadlift', 'Strength', 'Trap bar (or barbell)', 'r', 1, ['Stand mid-bar, chest up, arms long.', 'Push the floor away, hips and shoulders rising together.', 'Lower under control.'], 'Closest heavy lift to a two-foot jump position.'],
    ['bss', 'Bulgarian split squat', 'Strength', 'Bench, dumbbells', 'r', 1, ['Back foot on a bench, front foot well forward.', 'Drop straight down until the back knee nearly touches.', 'Drive through the whole front foot.'], 'Single-leg strength for one-foot take-offs, and evens out left and right.'],
    ['stepup', 'Knee-drive step-up', 'Strength', 'Knee-high box, dumbbells', 'r', 1, ['Whole foot on the box.', 'Stand up without pushing off the floor leg.', 'Finish tall with the free knee driven high.'], 'Trains the one-foot take-off position under load.'],
    ['hipthrust', 'Hip thrust', 'Strength', 'Bench, barbell', 'r', 1, ['Shoulders on a bench, bar over hips.', 'Drive hips up until your body is flat.', 'Pause one second at the top.'], 'Adds strength at full hip extension, where a jump finishes.'],
    ['nordic', 'Nordic hamstring curl', 'Strength', 'Anchor for feet', 'r', 0, ['Kneel with ankles held down.', 'Lower forward as slowly as you can, hips straight.', 'Catch with your hands and push back up.'], 'Protects hamstrings during fast run-ups.'],
    ['jumpsquat', 'Loaded jump squat', 'Power', 'Light dumbbells or trap bar', 'r', 1, ['Use a light load, up to about 20 to 30% of your squat.', 'Dip quickly to a quarter squat and jump.', 'Land softly and reset every rep.'], 'Turns strength into speed.'],
    ['clean', 'Hang power clean', 'Power', 'Barbell', 'r', 1, ['Bar at mid-thigh, hips back.', 'Jump and shrug the bar upward.', 'Catch on your shoulders in a quarter squat.'], 'Explosive triple extension. Swap for kettlebell swings if you have not been coached on it.'],
    ['swing', 'Kettlebell swing', 'Power', 'Kettlebell', 'r', 1, ['Hinge and hike the bell back.', 'Snap hips so the bell floats to chest height.', 'Let it fall, then hinge again.'], 'Fast hip extension that is simple to learn.'],
    ['medball', 'Overhead med ball throw', 'Power', 'Medicine ball', 'r', 1, ['Ball between knees in a quarter squat.', 'Explode up and throw it back over your head.', 'Leave the floor on each throw.'], 'Full-body power with little landing stress.'],
    ['pogo', 'Pogo hops', 'Plyometric', 'None', 'r', 0, ['Stay tall with nearly straight knees.', 'Bounce from the balls of your feet.', 'Spend as little time on the floor as possible.'], 'Teaches ankles to act like springs.'],
    ['snapdown', 'Snap-down landing', 'Plyometric', 'None', 'r', 0, ['Rise tall on your toes, arms overhead.', 'Drop fast into a quarter squat and freeze.', 'Knees over toes, quiet feet.'], 'Teaches you to absorb force before you add bigger jumps.'],
    ['boxjump', 'Box jump', 'Plyometric', 'Sturdy box', 'r', 0, ['Dip and swing your arms hard.', 'Jump for height and land softly on top.', 'Step down. Do not jump down.'], 'Maximal take-offs with a gentle landing.'],
    ['broad', 'Broad jump', 'Plyometric', 'Flat, grippy floor', 'r', 0, ['Swing arms back and load your hips.', 'Jump forward as far as you can.', 'Stick the landing for two seconds.'], 'Builds horizontal force that you convert to height.'],
    ['depth', 'Depth jump', 'Plyometric', '30 to 45 cm box', 'r', 0, ['Step off the box, do not jump off.', 'Touch the floor briefly and jump straight up.', 'Rest a full minute or more between sets.'], 'The strongest reactive drill in the plan. Skip it if your knees or Achilles are sore.'],
    ['bounds', 'Alternate-leg bounds', 'Plyometric', '20 m of space', 'r', 0, ['Run into long, floating strides.', 'Drive the front knee up.', 'Push the ground back quickly.'], 'Builds single-leg spring for a one-foot take-off.'],
    ['slhop', 'Single-leg hops', 'Plyometric', 'None', 'r', 0, ['Hop forward on one leg.', 'Keep hips level and land under your body.', 'Stick the last rep.'], 'Ankle stiffness and control on your take-off leg.'],
    ['approach', 'Approach jump', 'Jump skill', 'Hoop or wall', 'r', 0, ['Take three or four accelerating steps.', 'Make the second-last step long and low.', 'Plant fast, swing both arms, reach high.'], 'This is the dunk without the ball. Rest at least 60 seconds between efforts.'],
    ['penult', 'Penultimate step drill', 'Jump skill', 'None', 'r', 0, ['Walk through your last two steps.', 'Long low step, then a quick short plant.', 'Add speed only when it feels smooth.'], 'Turns run-up speed into height. Often the quickest technical gain.'],
    ['rimtouch', 'Rim or net touches', 'Jump skill', 'Hoop', 'r', 0, ['Pick a target just above your current best.', 'Full run-up, full effort.', 'Stop when your height drops.'], 'High-quality maximum jumps with a target.'],
    ['ballhandle', 'One-hand ball control', 'Jump skill', 'Basketball', 'r', 0, ['Palm or cuff the ball at the top of a jump.', 'Start with a tennis ball, then a mini ball.', 'Finish over an imaginary rim.'], 'Many first dunks fail on ball control, not height.'],
    ['lowdunk', 'Low-rim dunks', 'Jump skill', 'Adjustable hoop', 'r', 0, ['Set the rim where you succeed about seven times in ten.', 'Use your real run-up.', 'Raise it 5 cm when it gets easy.'], 'Rehearses timing at full speed.'],
    ['dunk', 'Full-height dunk attempts', 'Jump skill', '10 ft hoop', 'r', 0, ['Warm up fully.', 'Begin with a small ball, then full size.', 'Take 2 minutes between attempts.'], 'The goal itself.'],
    ['spanish', 'Spanish squat hold', 'Tendon', 'Strong band', 's', 0, ['Loop a band behind your knees, anchored in front.', 'Sit back with shins upright to about 70 to 90 degrees.', 'Hold hard and breathe.'], 'Loads the knee tendon safely, so it copes with jumping.'],
    ['calfiso', 'Single-leg calf hold', 'Tendon', 'Step, optional weight', 's', 1, ['Rise to mid-height on one foot.', 'Hold still with a straight knee.', 'Add weight when the time is easy.'], 'Builds a stiffer, tougher Achilles tendon.'],
    ['calf', 'Standing calf raise', 'Tendon', 'Step, dumbbell', 'r', 1, ['Full stretch at the bottom.', 'Rise over the big toe, pause at the top.', 'Take three seconds down.'], 'Ankles contribute to every take-off.'],
    ['soleus', 'Seated calf raise', 'Tendon', 'Bench, weight on knees', 'r', 1, ['Knees bent at 90 degrees.', 'Rise fully, pause.', 'Lower slowly.'], 'Trains the soleus, the main shock absorber in run-ups.'],
    ['tib', 'Tibialis raise', 'Tendon', 'Wall', 'r', 0, ['Lean back on a wall with feet out in front.', 'Pull your toes up as high as you can.', 'Lower slowly.'], 'Balances the calves and helps to keep shins happy.'],
    ['pullup', 'Pull-up', 'Upper and core', 'Bar', 'r', 1, ['Start from a dead hang.', 'Pull chest toward the bar.', 'Lower fully. Use a band if needed.'], 'Back strength supports a powerful arm swing.'],
    ['press', 'Dumbbell overhead press', 'Upper and core', 'Dumbbells', 'r', 1, ['Ribs down, glutes tight.', 'Press overhead until arms are straight.', 'Lower to shoulder height.'], 'Strong shoulders for the arm swing and the finish.'],
    ['pushup', 'Push-up', 'Upper and core', 'None', 'r', 0, ['Body in one straight line.', 'Chest to just above the floor.', 'Push up fast.'], 'Balanced pressing strength without equipment.'],
    ['row', 'Dumbbell row', 'Upper and core', 'Bench, dumbbell', 'r', 1, ['Hand on a bench, back flat.', 'Pull your elbow to your hip.', 'Lower with control.'], 'Upper back strength and posture.'],
    ['legraise', 'Hanging knee raise', 'Upper and core', 'Bar', 'r', 0, ['Hang still.', 'Bring knees to chest without swinging.', 'Lower slowly.'], 'Trunk and hip flexor strength for knee drive.'],
    ['pallof', 'Pallof press', 'Upper and core', 'Band or cable', 'r', 0, ['Stand side-on to the anchor.', 'Press the band straight out.', 'Do not let it rotate you.'], 'Keeps force from leaking through your trunk.'],
    ['plank', 'Front plank', 'Upper and core', 'None', 's', 0, ['Elbows under shoulders.', 'Squeeze glutes and ribs down.', 'Breathe while you hold.'], 'Basic trunk stiffness.'],
    ['ankle', 'Knee-to-wall ankle rocks', 'Mobility', 'Wall', 'r', 0, ['Foot a hand-width from a wall.', 'Drive the knee to the wall, heel down.', 'Move back as it gets easier.'], 'Ankle range allows a deeper, faster plant.'],
    ['couch', 'Couch stretch', 'Mobility', 'Wall or sofa', 's', 0, ['Back shin up a wall, other foot forward.', 'Squeeze the glute of the back leg.', 'Stay tall.'], 'Opens hip flexors that tighten from sitting.'],
    ['ninety', '90/90 hip switches', 'Mobility', 'None', 'r', 0, ['Sit with both knees at 90 degrees.', 'Rotate your knees from side to side.', 'Keep your chest up.'], 'Hip rotation for a smoother plant.'],
  ];
  const EX = {};
  E.forEach(([id, name, cat, equip, unit, load, how, why]) => (EX[id] = { id, name, cat, equip, unit, load: !!load, how, why }));

  const PHASES = [
    { n: 'Foundation', from: 1, to: 8, focus: 'Tendon tolerance, clean landings and good lifting form.', effort: 0 },
    { n: 'Strength', from: 9, to: 20, focus: 'Heavier squats and pulls. Jump volume stays modest.', effort: 1 },
    { n: 'Power', from: 21, to: 32, focus: 'Lift fast, jump with light loads, sharpen the run-up.', effort: 1 },
    { n: 'Spring', from: 33, to: 44, focus: 'Depth jumps and bounds. Lifting drops to maintenance.', effort: 1 },
    { n: 'Dunk', from: 45, to: 52, focus: 'Low-rim dunks, real attempts and extra freshness.', effort: 1 },
  ];
  // Session slots. min = typical length in minutes.
  const SLOTS = {
    A: { n: 'Lower strength', min: 60 },
    U: { n: 'Upper body and core', min: 45 },
    P: { n: 'Jump session', min: 45 },
    B: { n: 'Hinge and single leg', min: 60 },
  };
  // [exercise, sets, reps or seconds, per side?]
  const T = [
    { A: [['spanish', 4, 40], ['squat', 3, 8], ['rdl', 3, 8], ['bss', 3, 8, 1], ['calf', 3, 12], ['tib', 2, 15]],
      U: [['pullup', 3, 6], ['press', 3, 8], ['row', 3, 10, 1], ['pushup', 2, 12], ['legraise', 3, 10], ['couch', 2, 45, 1], ['ankle', 2, 10, 1]],
      P: [['pogo', 3, 15], ['snapdown', 3, 5], ['boxjump', 4, 3], ['penult', 4, 3, 1], ['plank', 3, 40]],
      B: [['calfiso', 4, 30, 1], ['trapbar', 3, 6], ['stepup', 3, 8, 1], ['nordic', 3, 4], ['soleus', 3, 12], ['pallof', 2, 10, 1]] },
    { A: [['spanish', 4, 45], ['squat', 4, 5], ['rdl', 3, 6], ['bss', 3, 6, 1], ['calf', 4, 8], ['tib', 2, 15]],
      U: [['pullup', 4, 5], ['press', 4, 6], ['row', 3, 8, 1], ['legraise', 3, 12], ['pallof', 3, 10, 1], ['couch', 2, 45, 1], ['ninety', 2, 10]],
      P: [['pogo', 3, 20], ['boxjump', 4, 3], ['broad', 4, 3], ['penult', 3, 3, 1], ['approach', 5, 1]],
      B: [['calfiso', 4, 40, 1], ['trapbar', 4, 4], ['stepup', 3, 6, 1], ['nordic', 3, 5], ['hipthrust', 3, 6], ['soleus', 3, 10]] },
    { A: [['spanish', 3, 45], ['squat', 4, 3], ['boxjump', 4, 3], ['jumpsquat', 4, 4], ['rdl', 3, 5], ['calf', 4, 8]],
      U: [['pullup', 4, 5], ['medball', 4, 5], ['press', 3, 6], ['row', 3, 8, 1], ['legraise', 3, 12], ['couch', 2, 45, 1]],
      P: [['pogo', 3, 20], ['broad', 3, 3], ['slhop', 3, 4, 1], ['approach', 8, 1], ['ballhandle', 3, 8, 1]],
      B: [['calfiso', 4, 40, 1], ['clean', 5, 3], ['trapbar', 3, 3], ['bss', 3, 5, 1], ['nordic', 2, 5], ['soleus', 3, 10]] },
    { A: [['spanish', 3, 45], ['squat', 3, 3], ['jumpsquat', 4, 3], ['rdl', 2, 6], ['calf', 3, 8], ['tib', 2, 15]],
      U: [['pullup', 3, 6], ['medball', 4, 4], ['press', 3, 6], ['row', 3, 8, 1], ['pallof', 3, 10, 1], ['ninety', 2, 10]],
      P: [['pogo', 3, 15], ['depth', 4, 3], ['bounds', 3, 6], ['rimtouch', 8, 1], ['ballhandle', 3, 8, 1]],
      B: [['calfiso', 4, 45, 1], ['clean', 4, 2], ['stepup', 3, 5, 1], ['nordic', 2, 5], ['approach', 5, 1], ['soleus', 3, 8]] },
    { A: [['spanish', 3, 40], ['squat', 3, 2], ['jumpsquat', 3, 3], ['rdl', 2, 5], ['calf', 3, 8]],
      U: [['pullup', 3, 5], ['press', 2, 6], ['row', 2, 8, 1], ['legraise', 2, 10], ['couch', 2, 45, 1], ['ankle', 2, 10, 1]],
      P: [['pogo', 3, 12], ['depth', 2, 3], ['lowdunk', 8, 1], ['dunk', 5, 1], ['ballhandle', 2, 6, 1]],
      B: [['calfiso', 3, 45, 1], ['trapbar', 2, 3], ['approach', 4, 1], ['lowdunk', 6, 1], ['nordic', 2, 4]] },
  ];
  const EFFORT = ['Leave about 3 reps in reserve on each lift.', 'Add a little weight. Leave 2 to 3 reps in reserve.', 'Hardest week of the block. Leave 1 to 2 reps in reserve, never grind.', 'Easy week: fewer sets, lighter weights. This is where you adapt.'];

  const phaseOf = (wk) => PHASES.findIndex((p) => wk >= p.from && wk <= p.to);
  const isTest = (wk) => wk === 1 || wk % 4 === 0;

  function session(slot, wk) {
    const p = phaseOf(wk), easy = wk % 4 === 0 || wk >= 51;
    let list = T[p][slot], title = SLOTS[slot].n, min = SLOTS[slot].min;
    let note = wk === 51 ? 'Taper week: stay sharp, finish fresh.' : EFFORT[(wk - 1) % 4];
    if (wk === 52) {
      note = 'Keep everything light before and after dunk day.';
      if (slot === 'P') { title = 'Dunk day'; note = 'Warm up for 15 minutes, take long rests and film your attempts.'; list = [['pogo', 2, 12], ['approach', 4, 1], ['lowdunk', 4, 1], ['dunk', 10, 1]]; }
      if (slot === 'B') { title = 'Easy movement'; min = 25; list = [['ankle', 2, 10, 1], ['couch', 2, 45, 1], ['ninety', 2, 10]]; }
    }
    if (easy && !(wk === 52 && slot === 'P')) min = Math.round(min * 0.7 / 5) * 5;
    const items = list.map(([ex, sets, reps, side]) => ({
      ex, reps, side: !!side,
      sets: easy && title !== 'Dunk day' ? Math.max(1, Math.round(sets * 0.6)) : sets,
    }));
    return { title, min, note, items, easy, test: slot === 'P' && isTest(wk), phase: p };
  }

  // Local-date helpers. Dates are 'YYYY-MM-DD' strings throughout.
  const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const toDate = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return iso(d); };
  const dow = (s) => (toDate(s).getDay() + 6) % 7; // Monday = 0
  const daysBetween = (a, b) => Math.round((toDate(b) - toDate(a)) / 864e5);
  const applyShifts = (date, shifts, after = 0) => shifts.reduce((d, s) => (s.at > after && d >= s.from ? addDays(d, s.days) : d), date);
  const weekStart = (set, wk) => applyShifts(addDays(set.start, (wk - 1) * 7), set.shifts || []);

  // settings {start, patterns:[{from, days:{A,U,P,B}}], shifts:[{from, days, at}]}; moves {sid: {date, skip, at}}
  function schedule(set, moves = {}) {
    const out = [], shifts = set.shifts || [], sd = dow(set.start);
    for (let wk = 1; wk <= 52; wk++) {
      const pat = set.patterns.filter((p) => p.from <= wk).sort((a, b) => a.from - b.from).pop();
      for (const slot of 'AUPB') {
        const day = pat ? pat.days[slot] : -1;
        if (!(day >= 0)) continue;
        const sid = 'w' + wk + '-' + slot, m = moves[sid];
        const base = applyShifts(addDays(set.start, (wk - 1) * 7 + ((day - sd + 7) % 7)), shifts);
        out.push({ sid, wk, slot, date: m && m.date ? applyShifts(m.date, shifts, m.at) : base, base, moved: !!(m && m.date), skip: !!(m && m.skip) });
      }
    }
    return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  }
  function weekAt(set, date) {
    let w = 0;
    for (let i = 1; i <= 52; i++) if (weekStart(set, i) <= date) w = i;
    return w;
  }
  const api = { EX, LIST: Object.values(EX), PHASES, SLOTS, T, session, schedule, weekStart, weekAt, phaseOf, isTest, iso, toDate, addDays, dow, daysBetween };
  if (typeof module !== 'undefined') module.exports = api; else root.Plan = api;
})(typeof window === 'undefined' ? globalThis : window);
