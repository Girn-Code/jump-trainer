# Dunk training

A phone-first web app with a 52-week plan for learning to dunk a basketball.

**Open the app:** https://girn-code.github.io/jump-trainer/

- Four sessions a week across five phases, with an easier week every fourth week
- 40 exercises with instructions
- Move, skip or pause sessions, and change your training days
- Log sets, weights and unscheduled workouts
- Charts for touch height, weekly training time and estimated strength

## Use it on an iPhone

Open the link in Safari, then tap Share and Add to Home Screen. Set up your plan from the home-screen icon, because it can keep separate data from Safari.

## Your data

Everything you enter stays in your own browser. There is no account, sync or backup, so clearing website data or deleting the app erases your history.

## Before you train

This is a general plan, not medical or coaching advice, and no coach has reviewed it. Check with a doctor or physio first if you have an injury or a heart condition.

## Development

Plain HTML, CSS and JavaScript with no build step. Serve the folder with any static server, such as `python -m http.server`. The exercises and programme are in `plan.js`; the screens, charts and storage are in `app.js`.
