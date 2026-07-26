import puppeteer from 'puppeteer-core';

const CHROME_URL = process.env.CHROME_URL || 'http://127.0.0.1:9222';
const [cmd, ...args] = process.argv.slice(2);

async function connect() {
  return await puppeteer.connect({ browserURL: CHROME_URL });
}

async function main() {
  switch (cmd) {
    case 'list-targets': {
      const browser = await connect();
      const targets = browser.targets();
      for (const t of targets) {
        console.log(`${t.type()}\t${t.url().slice(0, 120)}`);
      }
      await browser.disconnect();
      break;
    }

    case 'list-extensions': {
      const browser = await connect();
      const [page] = await browser.pages();
      const exts = await page.evaluate(() =>
        new Promise(resolve =>
          chrome.management.getAll(resolve)
        )
      );
      for (const e of exts) {
        console.log(`${e.enabled ? 'ON ' : 'OFF'} ${e.id}  ${e.name} v${e.version}`);
      }
      await browser.disconnect();
      break;
    }

    case 'reload-extension': {
      const id = args[0];
      if (!id) { console.error('Usage: browser.js reload-extension <id>'); process.exit(1); }
      const browser = await connect();
      const [page] = await browser.pages();
      await page.evaluate((extId) =>
        new Promise(resolve => {
          chrome.management.setEnabled(extId, false, () =>
            chrome.management.setEnabled(extId, true, resolve)
          );
        }), id
      );
      console.log(`Reloaded ${id}`);
      await browser.disconnect();
      break;
    }

    case 'screenshot': {
      const url = args[0];
      if (!url) { console.error('Usage: browser.js screenshot <url> [output.png]'); process.exit(1); }
      const out = args[1] || 'screenshot.png';
      const browser = await connect();
      const page = await browser.newPage();
      await page.goto(url, { waitUntil: 'networkidle2' });
      await page.screenshot({ path: out, fullPage: true });
      console.log(`Saved ${out}`);
      await page.close();
      await browser.disconnect();
      break;
    }

    case 'eval': {
      const code = args.join(' ');
      if (!code) { console.error('Usage: browser.js eval <js-code>'); process.exit(1); }
      const browser = await connect();
      const [page] = await browser.pages();
      const result = await page.evaluate(code);
      console.log(JSON.stringify(result, null, 2));
      await browser.disconnect();
      break;
    }

    case 'reload-self': {
      const id = args[0];
      if (!id) { console.error('Usage: browser.js reload-self <extension-id>'); process.exit(1); }
      const browser = await connect();
      const targets = browser.targets();
      for (const t of targets) {
        if (t.url().includes(id)) {
          const page = await t.page();
          if (page) {
            await page.evaluate(() => chrome.runtime.reload());
            console.log(`Called runtime.reload on ${id}`);
          }
          break;
        }
      }
      await browser.disconnect();
      break;
    }

    default:
      console.log(`
Usage: node browser.js <command> [args]

Commands:
  list-targets              List all browser targets (tabs, extensions, etc.)
  list-extensions           List all installed extensions
  reload-extension <id>     Reload an extension by ID
  reload-self <id>          Call runtime.reload() on an extension's page
  screenshot <url> [file]   Full-page screenshot of a URL
  eval <code>               Execute JS in the active tab
`);
  }
}

main().catch(err => { console.error(err); process.exit(1); });
