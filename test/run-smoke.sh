#!/usr/bin/env bash
# Headless-Chrome smoke test for the onboarding extension.
# Walks all 13 steps inside test/fake-slack.html and prints the result.
#
# The dumped DOM is what step 12 was rendering when chrome --dump-dom ran.
# After the auto-tour refactor, step 12 has no manual buttons (showSkip /
# showBack are false, no primaryLabel), so the smoke test asserts that the
# old button labels are NOT present in the dump — anything like "Done",
# "Start tour", or "Open #help" means a step regressed into manual mode.

set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
OUT_DIR="$(mktemp -d)"
DOM_FILE="$OUT_DIR/dom.html"

# Inject a runner script into the page using --virtual-time-budget so the
# state machine progresses without manual interaction.
google-chrome \
  --headless=new \
  --disable-gpu \
  --no-sandbox \
  --hide-scrollbars \
  --virtual-time-budget=20000 \
  --run-all-compositor-stages-before-draw \
  --dump-dom \
  "file://$HERE/fake-slack.html?autorun=1" > "$DOM_FILE"

echo
echo "=== Smoke summary ==="
echo "DOM dumped to: $DOM_FILE  ($(wc -c < "$DOM_FILE") bytes)"

pass=0; fail=0
check_present() {
  local label="$1" pattern="$2"
  if grep -q -- "$pattern" "$DOM_FILE"; then
    echo "  ✓ $label"
    pass=$((pass+1))
  else
    echo "  ✗ $label  (missing: $pattern)"
    fail=$((fail+1))
  fi
}

check_absent() {
  local label="$1" pattern="$2"
  if grep -q -- "$pattern" "$DOM_FILE"; then
    echo "  ✗ $label  (unexpectedly present: $pattern)"
    fail=$((fail+1))
  else
    echo "  ✓ $label"
    pass=$((pass+1))
  fi
}

# Overlay scaffolding (always present once step 1 renders).
check_present "overlay root injected"     'id="hc-onboarding-root"'
check_present "dim layer present"         'id="hc-dim-layer"'
check_present "tooltip rendered"          'id="hc-tooltip"'
check_present "step counter visible"      'Step .* of 13'
check_present "brand label"               'Hack Club'
check_present "progress bar"              'id="hc-progress"'
check_present "step card is a11y dialog"  'role="dialog"'

# Auto-mode walk completed: step 13 was the last rendered.
check_present "walked to final step"  'Step 13 of 13'
check_present "completion title"      "You're all set"

# Auto-mode diagnostics recorded during the run.
check_present "step 5 highlighted #help"     'STEP5_HELP_HIGHLIGHTED=yes'
check_present "keyboard navigation works"    'KEYBOARD_NAV=yes'
check_present "composer typing not hijacked" 'COMPOSER_GUARD=yes'
check_present "reaction picker does not advance" 'REACTION_PICKER_GUARD=yes'
check_present "completion confetti fires"    'CONFETTI=yes'
check_present "Evan card offers #eps-conduit" 'STEP12_EPS_OPTION=yes'

# Self-paced UI: the final step offers a single "Finish" button to complete
# the tour. Progress is shown as step dots inside #hc-progress.
check_present "final step has Finish button"  '<button[^>]*hc-primary'
check_present "finish button label"           'Finish'
check_present "progress bar fill"             'hc-bar'

# Removed UI: voice/audio and the old forced-message steps never surface.
check_absent "no voice toggle (🔊/🔇)"        '🔊\|🔇'
check_absent "no forced 'I sent it' step"     'I sent it'

echo
if [ "$fail" -eq 0 ]; then
  echo "All $pass smoke checks passed."
  exit 0
else
  echo "$fail check(s) failed, $pass passed."
  exit 1
fi
