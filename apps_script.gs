/**
 * ============================================================================
 *  Lexical Decision Demo — Google Apps Script collector
 *  Receives the JSON payload POSTed by index.html and appends one row per
 *  trial to a Google Sheet.
 * ============================================================================
 *
 *  DEPLOYMENT — do these in order. It takes about five minutes.
 *
 *  1.  Create the Sheet.
 *      Go to https://sheets.new  and give it a name, e.g. "PSYC 572 lexdec".
 *      Leave it empty. The script writes its own header row on the first POST.
 *
 *  2.  Open the script editor bound to that Sheet.
 *      Extensions  ▸  Apps Script.
 *      (Use this route, not a standalone script — a bound script gets the
 *      Sheet without you pasting an ID anywhere.)
 *
 *  3.  Replace everything in Code.gs with the contents of this file, then
 *      click the save icon.
 *
 *  4.  Set SHEET_NAME below if your tab is not called "Sheet1".
 *      Look at the tab name at the bottom of the Sheet.
 *
 *  5.  Deploy.
 *      Deploy  ▸  New deployment
 *      Click the gear next to "Select type"  ▸  Web app
 *        Description:      lexdec collector
 *        Execute as:       Me (your@email)          <-- REQUIRED
 *        Who has access:   Anyone                   <-- REQUIRED, see below
 *      Deploy.
 *
 *      *** "Who has access" MUST be "Anyone". ***
 *      Not "Anyone with Google Account" — that one demands a Google login and
 *      redirects the browser to a sign-in page, which a fetch() from a static
 *      page cannot follow. Your students would silently fail to submit.
 *      "Anyone" means the SCRIPT is publicly callable. It does NOT make your
 *      Sheet public: the script runs as you, and nobody can read the Sheet.
 *
 *      If your Google Workspace domain hides the "Anyone" option, your admin
 *      has blocked public web apps. Fall back to CSV collection — the demo is
 *      designed to work fine without any of this.
 *
 *  6.  Authorise.
 *      Google shows "Authorization required" ▸ Review permissions ▸ pick your
 *      account ▸ "Google hasn't verified this app" ▸ Advanced ▸
 *      "Go to <name> (unsafe)" ▸ Allow. This warning is normal for your own
 *      unpublished script.
 *
 *  7.  Copy the Web app URL. It ends in  /exec  — NOT  /dev.
 *      The /dev URL only works while you are logged in and will fail for
 *      students.
 *
 *  8.  Paste it into index.html, in the APPS_SCRIPT_URL constant near the top:
 *          const APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfy…/exec";
 *      Commit and push.
 *
 *  9.  Test before class. Open the /exec URL directly in a browser tab: you
 *      should see {"status":"ok","message":"lexdec collector is live"...}.
 *      Then run the demo yourself once and confirm a row appears in the Sheet.
 *
 *  IF YOU EDIT THIS SCRIPT LATER: Deploy ▸ Manage deployments ▸ pencil icon ▸
 *  Version: "New version" ▸ Deploy. Editing alone changes nothing at the /exec
 *  URL. This is the single most common reason "my fix didn't work".
 *
 *  ---------------------------------------------------------------------------
 *  WHY THERE IS NO CORS CODE HERE
 *  Apps Script does not let you set response headers, so you cannot answer a
 *  CORS preflight. index.html therefore sends Content-Type: text/plain, which
 *  makes the POST a "simple request" that browsers issue with no preflight at
 *  all. That is why the payload arrives as a raw JSON string in
 *  e.postData.contents rather than as a parsed form. Do not "fix" the client
 *  to send application/json — that reintroduces the preflight and breaks it.
 *  ---------------------------------------------------------------------------
 */

/** Tab name inside the Sheet that rows are appended to. */
var SHEET_NAME = 'Sheet1';

/** Column order. Must match COLUMNS in index.html. server_received is added
 *  here, on the server, because a client clock cannot be trusted. */
var COLUMNS = [
  'server_received',
  'participant_code', 'trial_number', 'phase', 'string_top', 'string_bottom',
  'condition', 'correct_response', 'response_given', 'accuracy', 'rt_ms',
  'timestamp', 'focus_lost', 'input_method', 'user_agent',
  'screen_width', 'screen_height', 'window_width', 'window_height',
  'device_pixel_ratio', 'est_frame_ms'
];


/**
 * Handles the POST from index.html.
 * Always returns 200 with a JSON body; the client ignores it either way.
 */
function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    // Two students finishing at the same instant would otherwise interleave
    // their appends and can corrupt the last row.
    lock.waitLock(25000);

    if (!e || !e.postData || !e.postData.contents) {
      return json({ status: 'error', message: 'empty request body' });
    }

    var payload = JSON.parse(e.postData.contents);
    var trials  = payload.trials;
    if (!trials || !trials.length) {
      return json({ status: 'error', message: 'no trials in payload' });
    }

    var sheet = getSheet_();
    var stamp = new Date();

    var rows = trials.map(function (t) {
      return COLUMNS.map(function (col) {
        if (col === 'server_received') return stamp;
        var v = t[col];
        return (v === undefined || v === null) ? '' : v;
      });
    });

    sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, COLUMNS.length)
         .setValues(rows);

    return json({
      status: 'ok',
      participant_code: payload.participant_code || '',
      rows_written: rows.length
    });

  } catch (err) {
    // Log rather than throw: a 500 gives the student a scary console error and
    // buys us nothing. index.html treats any outcome as "carry on".
    console.error(err);
    return json({ status: 'error', message: String(err) });
  } finally {
    try { lock.releaseLock(); } catch (ignore) {}
  }
}


/**
 * Visiting the /exec URL in a browser hits this. Purely a health check so you
 * can confirm the deployment is live before class.
 */
function doGet(e) {
  var n = 0;
  try { n = Math.max(0, getSheet_().getLastRow() - 1); } catch (err) {}
  return json({
    status: 'ok',
    message: 'lexdec collector is live',
    rows_stored: n
  });
}


/** Returns the target sheet, creating it and its header row if needed. */
function getSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(SHEET_NAME);

  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, COLUMNS.length).setValues([COLUMNS]);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, COLUMNS.length).setFontWeight('bold');
  }
  return sheet;
}


function json(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}


/**
 * OPTIONAL. Run this once from the editor (select it in the function dropdown
 * and press Run) to write a fake participant's rows and confirm the Sheet
 * plumbing works before you deploy anything. Delete the rows afterwards.
 */
function testWriteFakeRow() {
  var fake = {
    participant_code: 'TESTAB',
    trials: [{
      participant_code: 'TESTAB', trial_number: 1, phase: 'test',
      string_top: 'BREAD', string_bottom: 'BUTTER', condition: 'associated',
      correct_response: 'YES', response_given: 'YES', accuracy: 1, rt_ms: 612.5,
      timestamp: new Date().toISOString(), focus_lost: 0, input_method: 'key',
      user_agent: 'manual test', screen_width: 1512, screen_height: 982,
      window_width: 1512, window_height: 900, device_pixel_ratio: 2,
      est_frame_ms: 16.67
    }]
  };
  var res = doPost({ postData: { contents: JSON.stringify(fake) } });
  Logger.log(res.getContent());
}
