# Lexical Decision Demo — Meyer & Schvaneveldt (1971)

A browser replication of the **original 1971 simultaneous-pair paradigm**: two letter strings
appear at the same time, one above the other, and the participant makes one decision about the
pair — **YES** if both are words, **NO** if either is not.

This is *not* the modern prime→target sequential variant. Nothing here uses PsychoPy.

> Meyer, D. E., & Schvaneveldt, R. W. (1971). Facilitation in recognizing pairs of words:
> Evidence of a dependence between retrieval operations. *Journal of Experimental Psychology,
> 90*(2), 227–234.

The demo follows **Experiment I** (the yes/no lexical decision task). Experiment II in the same
paper is the same/different variant and is not implemented here.

**Live**

| | |
|---|---|
| Run the experiment | **https://kalilwarren.github.io/psyc572-lexdec/** |
| Instructor dashboard | **https://kalilwarren.github.io/psyc572-lexdec/analysis.html** |

**Files**

| File | What it is |
|---|---|
| `index.html` | The entire experiment. Vanilla JS, no build step, no dependencies, no CDN. |
| `analysis.html` | Instructor dashboard. Drop the CSVs in, project the result. Same constraints: self-contained, offline. |
| `apps_script.gs` | Optional Google Sheets collector, with deployment instructions in its header. |
| `verify_design.js` | Checks the stimulus list satisfies the design. `node verify_design.js` |
| `README.md` | This file. |

Open `index.html` by double-clicking it and the whole thing runs offline from `file://`.
Runs ~4 minutes: 8 practice trials with feedback, then 32 test trials without.
`analysis.html` is the projector view for immediately afterwards; it works offline too.

---

## 1. Publishing

Already published, from `main`, folder `/ (root)`:
**https://kalilwarren.github.io/psyc572-lexdec/**

To push a change:

```bash
git add -A && git commit -m "what changed" && git push
```

Pages rebuilds in 30–90 seconds. Hard-reload (Cmd-Shift-R) if you still see the old version.

The entry file **must** stay named `index.html` at the repo root, or the URL 404s.
`EBSCO-FullText-08_25_2026.pdf` is in `.gitignore` on purpose: it is licensed database content
and this is a public repository.

**Getting it onto 25 laptops fast:** put the URL in a QR code (`qr.io`, or Chrome's address-bar
**Share ▸ QR code**) and project it. Or use a redirect service so you can read the link aloud.

**Offline fallback.** If campus Wi-Fi fails, email `index.html` as an attachment or hand it
round on a USB stick. Opened from `file://` everything works except the Sheets upload — students
use **Download my data** or **Copy CSV to clipboard** instead. This is deliberate; the demo
never depends on the network.

---

## 2. Wire up the Google Sheet (optional)

Full step-by-step instructions are in the comment header of `apps_script.gs`. The short version:

1. New Sheet ▸ **Extensions ▸ Apps Script** ▸ paste in `apps_script.gs` ▸ save.
2. **Deploy ▸ New deployment ▸ Web app**, with:
   - **Execute as: Me**
   - **Who has access: Anyone**  ← must be *Anyone*, **not** "Anyone with Google Account"
3. Authorise (click through the "Google hasn't verified this app" warning — it's your script).
4. Copy the `/exec` URL — **not** the `/dev` URL, which only works while *you* are logged in.
5. Paste it into the clearly-labelled constant at the top of `index.html`:
   ```js
   const APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfy…/exec";
   ```
6. Push. Test it yourself once before class and confirm a row lands in the Sheet.

"Who has access: Anyone" makes the *script* publicly callable so anonymous browsers can POST to
it. It does **not** make your Sheet readable by anyone — the script runs under your account.

If it's empty, unreachable, or broken, the page moves on to the results screen silently and
still offers the CSV. It never blocks and never shows an error dialog. That is the intended
behaviour, not a fallback bolted on.

**To collect data without any of this:** leave the URL empty, have students hit
**Download my data**, and collect the CSVs however you like. Every CSV has the same header row,
so `cat *.csv` after stripping duplicate headers gives you the class dataset.

---

## 3. Code ▸ design map

Point students at these while the demo is on screen.

| Element of the 1971 design | Where it lives in the code | Note |
|---|---|---|
| **The stimulus list *is* the design** | `FIRST_WORDS`, `TARGETS`, `DERANGEMENT`, `WORD_NONWORD`, `NONWORD_NONWORD` in `index.html`, between the `STIMULI START` / `STIMULI END` markers | Everything the experiment can possibly find is decided here. |
| **The independent variable** | `condition` field on each trial object, set in `buildTestTrials()` | Four levels, 8 trials each. |
| **The associated/unassociated control** | `DERANGEMENT` | The re-pairing. See §4. |
| **Top = stimulus term, bottom = response term** | `buildTestTrials()` always puts `FIRST_WORDS[i]` on top | The paper did the same: "the top string (e.g., BREAD) was always a stimulus term from the norms… while the bottom string (e.g. BUTTER) was always a response term." |
| **Nonword construction** | `WORD_NONWORD`, `NONWORD_NONWORD`; source word in the comment on each line | The paper's rule: take a common word, replace at least one letter, vowel for vowel and consonant for consonant. `verify_design.js` checks this holds. |
| **Randomisation** | `shuffle()` / `shuffleWithLag()` / `orderTrials()` | Fisher–Yates from `crypto.getRandomValues`, with modulo-bias rejection; independent per participant, so condition is not confounded with serial position, practice, or fatigue. |
| **The dependent variable** | `onKey()` / `onButton()` → `registerResponse()` | RT is captured on the *first line* of the raw handler. Everything after that line is measurement error. |
| **Trial structure (500 ms fixation → pair until response → 750 ms ITI)** | `runTrial()`, constants `FIXATION_MS`, `ITI_MS` | |
| **Stimulus onset (the zero point of the RT)** | The double `requestAnimationFrame` inside `runTrial()` | The clock starts after the pixels change, not after the DOM changes. |
| **Practice with feedback vs. test without** | `state.phase`, the branch at the end of `registerResponse()` | Feedback exists to teach the mapping, then is removed so it can't affect the DV. |
| **Data-quality controls** | `focus_lost`, `est_frame_ms`, `input_method`, `user_agent`, screen/window size | Recorded, never used to silently drop trials. That decision is the analyst's. |
| **The analysis** | `meanRT()` | Correct **YES** responses only, test phase only. Errors are excluded because an error RT is not a measurement of the process you care about. |

The timing rationale is written out in full in the comment block above the `TIMING` section of
`index.html` — it's meant to be projected.

---

## 4. The control that makes this interpretable

Associated and unassociated pairs are built from **the same 16 words**. The unassociated list is
a *derangement*: each first word is re-paired with a different word's associate.

```
  associated          unassociated
  BREAD / BUTTER  →   BREAD  / QUEEN
  NURSE / DOCTOR  →   NURSE  / SOCK
  KING  / QUEEN   →   KING   / PEPPER
  CAT   / DOG     →   CAT    / NEEDLE
  TABLE / CHAIR   →   TABLE  / DOG
  SALT  / PEPPER  →   SALT   / CHAIR
  THREAD/ NEEDLE  →   THREAD / BUTTER
  SHOE  / SOCK    →   SHOE   / DOCTOR
```

BUTTER appears with BREAD **and** with THREAD. DOCTOR appears with NURSE **and** with SHOE.

This matters because the two conditions are now matched on *every* lexical property — length,
frequency, orthographic neighbourhood, imageability, whatever anyone raises — for the trivial
and unarguable reason that they contain **literally the same words**. Nothing was matched by
hand and nothing needs to be. The only thing that differs between conditions is which word sits
next to which.

Ask the class: *what would you conclude from a BREAD/BUTTER vs. NURSE/CHAIR comparison?*
Nothing, because BUTTER and CHAIR are different words and could differ on anything.

Run `node verify_design.js` to confirm the overlap is actually present in the shipped file
rather than taking this document's word for it.

---

## 5. Fidelity to the original, and what is wrong with this demo

Everything below is checkable against the paper itself (Meyer & Schvaneveldt, 1971, *JEP*
**90**(2), 227–234); quotations are from the original. The PDF is not included in this
repository — it is licensed database content, so get it through your library.

### What matches the paper

| | Meyer & Schvaneveldt (1971), Exp. I | This demo |
|---|---|---|
| Display | Two strings simultaneously, one above the other | Same |
| Task | "yes" if both are words, else "no" | Same |
| Unassociated pairs | Formed "by randomly interchanging the response terms between the 48 pairs of associated words" | Same idea, fixed derangement of 8 pairs |
| Top / bottom roles | Top = stimulus term, bottom = associate | Same |
| Nonwords | Common word with ≥1 letter replaced, vowel→vowel, consonant→consonant; pronounceable; length-matched | Same rule, source words in comments |
| Nonword display position | Each string assigned equally often to top and bottom | 4 top / 4 bottom |
| Proportion "yes" | Half of all trials | 16 of 32 |
| RT measured | Stimulus onset → response, display terminated by response | Same |
| Practice with feedback, then test | Two practice blocks, feedback throughout | 8 practice with feedback, 32 test without |

### What does not match, in descending order of how much it matters

1. **Each participant here sees every critical word twice; in the original, no
   participant saw any string twice.** The paper is explicit: *"No S saw any
   string of letters more than once."* They achieved this with **six lists of 96
   stimuli**, each participant randomly assigned one — the derangement was
   counterbalanced *across* subjects, so BUTTER appeared with BREAD for one
   participant and with a different word for another. This demo has one list, so
   the second occurrence of each word carries repetition priming that the
   original design specifically eliminated. **This is the sharpest available
   criticism and the discussion is worth steering there.** The shuffle forces
   repeats at least 4 trials apart, which reduces the problem without solving it.
   Ask the class to design the two-list version — it is a genuinely good exercise
   and they have everything they need.
2. **The stimuli are not normed.** The paper drew associates from the
   **Connecticut Free Associational Norms** (Bousfield, Cohen & Whitmarsh, 1961),
   used only the **first or second most frequent** associate, verified that
   unassociated pairs were *never* first or second associates, and reported
   median length and median frequency from Kučera & Francis (1967). **This demo
   consulted none of that.** The associates here were chosen by judgment. **No
   association strengths, frequency counts, or neighbourhood-density values were
   measured, and none are cited anywhere in this repo.** "BREAD → BUTTER feels
   strong" is an intuition, not a measurement. The honest fix is a norming study,
   which is itself an experiment — which is the point.
3. **8 trials per condition per person, and ~25 people.** The original ran 12
   participants × 96 test trials each, 48 of them in the two critical conditions.
   The results screen says out loud that one participant's number proves nothing;
   that framing is deliberate.
4. **Uncontrolled hardware.** They used a Perceptoscope, a rear-projection screen,
   finger keys, and a 1,000-Hz oscillator counting cycles to the millisecond. You
   have whatever your students brought. Different browsers, refresh rates, and
   keyboard/touchscreen polling each add tens of milliseconds — and *different*
   tens on different devices. This is survivable only because the comparison is
   **within-subject**: a constant device offset subtracts out of an
   associated-minus-unassociated difference. It would wreck a between-subject
   comparison. `est_frame_ms`, `user_agent`, and `input_method` are in the data
   so students can check this rather than assume it.
5. **Uncontrolled environment.** They sat one participant at a time in front of a
   darkened screen for 45 minutes. Your students are in a room together with
   phones. `focus_lost` flags trials where the window lost focus; it cannot see
   someone who just looked away.
6. **No payment contingency.** The original paid $3 and deducted money for slow
   blocks and errors, explicitly to control the speed–accuracy trade-off. Nothing
   here motivates speed, so expect slower and more variable RTs, and be careful
   about reading a null result as a failure to replicate.
7. **Self-selected, non-naive participants** who are enrolled in the course and
   several of whom will have read the paper.
8. **No counterbalancing of response hand or button position.** The original used
   right index finger for "yes", left for "no". Here YES is always on the left of
   the screen and the Y/N keys are wherever they are on that keyboard.

## 6. Aggregating the class data

### In class: `analysis.html`

Open it, drop the data in, project it. It needs no server and no network.

It accepts **any** of these, and works out which it is looking at:

- one combined CSV exported from the Google Sheet (**File ▸ Download ▸ CSV**),
- every student's individual `lexdec_XXXXXX.csv` dropped in together,
- a whole folder dragged onto the page,
- CSV text pasted into the box, if drag-and-drop misbehaves on the podium machine.

Mixing sources is safe. If you drop the Sheet export *and* the individual downloads, the
duplicated rows are detected by participant + trial + timestamp, ignored, and reported on
screen rather than silently double-counted.

What it shows, in order:

| Panel | What it is for |
|---|---|
| **What the analysis threw away** | Rows in → practice dropped → errors dropped → RT outliers dropped → rows remaining, each with a percentage. The point is that students see how much data an analysis discards before producing a number. |
| **The result** | Priming effect in ms, `t(df)`, `p`, a 95% CI, and Cohen's *dz*, in one plain-language line. |
| **The caveat** | Rendered on the page, not in the speaker notes. Text changes depending on whether the result was significant; a null gets an explicit "this is uninformative, not evidence of no effect". |
| **Condition means** | Bar chart with ±1 SEM error bars, and a note saying why those error bars are *not* the right thing to eyeball for a within-subject comparison. |
| **Every participant, individually** | A slopegraph: one line per person, coloured by direction. This is the panel that earns its place — it shows how many students came out backwards, which the two bars hide completely. |
| **Per-participant means** | The table behind the plot. |

The two exclusion thresholds are `RT_MIN_MS` and `RT_MAX_MS`, declared together at the top of
the script. **Changing one live and reloading is worth doing in front of the class** — it makes
the point that an "objective" result rests on choices that usually go unreported.

The statistics are implemented in the file (Lanczos log-gamma → incomplete beta → Student's *t*),
not pulled from a library, so students can read them. They agree with R's `pt()`/`qt()` and with
`scipy.stats.ttest_rel` to about 1e-12.

**Export combined dataset** writes one tidy long-format CSV of every trial from every
participant, with a `source_file` column added for provenance. It is deliberately **not**
cleaned: practice trials, error trials, out-of-range RTs, malformed rows and the full
`user_agent` strings are all still in there. That is the file to keep for the data-wrangling
exercise later in the semester.

### Afterwards: doing it properly

Students should reproduce the dashboard's number themselves. Exclude practice, exclude errors,
apply the cut-offs, aggregate by participant, then test across participants:

```r
library(dplyr)
d <- read.csv("lexdec_class_combined.csv") |>
  filter(phase == "test", accuracy == 1, focus_lost == 0,
         rt_ms >= 200, rt_ms <= 3000,
         condition %in% c("associated", "unassociated"))

# by-participant means, then a paired test across participants
per_p <- d |> group_by(participant_code, condition) |>
              summarise(rt = mean(rt_ms), .groups = "drop")

per_p |> group_by(condition) |> summarise(mean_rt = mean(rt), n = n())
t.test(rt ~ condition, data = per_p, paired = TRUE)
```

Points worth making at the projector:

- Aggregate over **participants**, not over raw trials — trials within a person are not
  independent, and pooling them inflates your n and shrinks your p-value for free. The dashboard
  does it the right way; ask the class to work out why the wrong way is tempting.
- **The number to beat.** In the original Exp. I, correct "yes" responses averaged **855 ms for
  associated pairs vs. 940 ms for unassociated pairs — an 85 ± 19 ms advantage**,
  *F*(1, 11) = 20.6, *p* < .001. Error rates did not differ significantly between the two
  conditions, so it was not a speed–accuracy trade-off. If the class gets nothing, ask what
  would have to be true for a null to be informative, and how many participants and items
  they'd need before it meant anything.
- **A second effect they can look for, free.** The original found "no" responses were
  **183 ± 14 ms faster when the nonword was on top** (904 ms) than when the word was on top
  (1,087 ms), and that the word-on-top pairs drew a 27.6% error rate against 7.8%. The
  `word_nonword` trials here are balanced 4 top / 4 bottom, so this is testable from the same
  dataset — filter `condition == "word_nonword"` and split by whether `string_top` is the word.
  It is a good reminder that a well-built list answers questions you didn't set out to ask.
- The `word_nonword` and `nonword_nonword` conditions exist primarily so that "YES" is not
  always correct — without them a participant could score 100% without reading anything. Worth
  asking why an experiment needs trials it did not set out to analyse.
- The dashboard's slopegraph is the honest version of the bar chart. If the group effect is real
  but the individual lines go both ways, that is what a small within-subject effect buried in
  individual noise actually looks like.

## 7. Privacy

No names, no email, no login, no cookies, no analytics, no third-party requests. Each
participant gets a random 6-character code generated in their own browser. Recorded data are the
trials seen, the responses, the RTs, and device information (`user_agent`, screen and window
size) kept as data-quality columns. The consent screen states all of this, offers **"I'd rather
not"**, and says participation is voluntary and stoppable at any time.

`user_agent` is a moderately identifying string in a small class. If that bothers you for your
setting, delete `"user_agent"` from the `COLUMNS` array in `index.html` — nothing else depends
on it.

`analysis.html` reads the files you drop into it entirely inside your browser. It has no
network code of any kind: nothing is uploaded, and it works with the Wi-Fi off.

This is a teaching demonstration, not research, and is not IRB-reviewed. If you intend to
analyse or publish anything from it, that changes and you need approval first.
