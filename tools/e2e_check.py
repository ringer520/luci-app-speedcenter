#!/usr/bin/env python3
"""Headless-browser end-to-end check of the SpeedCenter UI.

Loads preview/index.html (which uses a mock adapter), exercises every tab and
control, captures console/page errors and writes screenshots to dist/screens/.
"""
import os
import sys
import time
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PREVIEW = os.path.join(ROOT, "preview", "index.html")
SHOTS = os.path.join(ROOT, "dist", "screens")
os.makedirs(SHOTS, exist_ok=True)

URL = "file:///" + PREVIEW.replace("\\", "/")


def main():
    errors = []
    results = []

    def check(name, cond, detail=""):
        status = "PASS" if cond else "FAIL"
        results.append((status, name, detail))
        print(f"  [{status}] {name}" + (f" - {detail}" if detail else ""))

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page(viewport={"width": 1360, "height": 1000})
        page.on("console", lambda m: errors.append(f"console.{m.type}: {m.text}") if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))

        page.goto(URL, wait_until="load")
        page.wait_for_selector(".sc-app", timeout=10000)
        time.sleep(0.8)

        # ---- Structure ----
        check("app shell rendered", page.locator(".sc-app").count() == 1)
        check("header/brand present", page.locator(".sc-brand h1").inner_text() == "SpeedCenter")
        tabs = page.locator(".sc-tab")
        check("3 tabs present", tabs.count() == 3, f"found {tabs.count()}")
        tab_texts = [tabs.nth(i).inner_text() for i in range(tabs.count())]
        check("tab labels", tab_texts == ["测速概览", "历史记录", "设置"], str(tab_texts))
        check("egress IPs shown on overview", "183.192.196.42" in (page.locator("#sc-egress-cn").text_content() or "") and "203.74.120.18" in (page.locator("#sc-egress-global").text_content() or ""))
        check("embedded latency cards present on overview", page.locator(".sc-ping-row").count() >= 12,
              f"rows={page.locator('.sc-ping-row').count()}")
        check("latency mini sample bars rendered", page.locator(".sc-mini-bars").count() >= 12)
        page.screenshot(path=os.path.join(SHOTS, "01_overview.png"), full_page=True)

        # ---- Overview: speed test ----
        check("speed cards present", page.locator(".sc-region").count() == 2)
        check("only 2 region buttons (no both)", page.locator(".sc-seg-btn").count() == 2)
        check("1/2/3 stepper removed", page.locator(".sc-stepper").count() == 0)
        check("overview trend card removed", page.locator(".sc-trendcard").count() == 0)
        check("idle pill hidden when idle", not page.locator(".sc-pill").is_visible())
        check("custom plugin SVG logo rendered", page.locator(".sc-logo svg").count() == 1)
        check("github link present in header", "ringer520/luci-app-speedcenter" in (page.locator("#sc-github-link").get_attribute("href") or ""))
        check("update button present in header", page.locator("#sc-update-btn").count() == 1)
        check("telemetry bar has 3 compact items", page.locator(".sc-telemetry-bar .sc-t-item").count() == 3)
        check("cn node selector has auto + 3 nodes", page.locator("#sc-cn-node option").count() == 4)
        page.select_option("#sc-cn-node", "tencent")
        check("cn node selectable", page.input_value("#sc-cn-node") == "tencent")
        check("shared grand gauge rendered", page.locator(".sc-gauge svg").count() == 1)
        page.click('.sc-seg-btn[data-region="global"]')
        check("region selectable", page.locator('.sc-seg-btn[data-region="global"].active').count() == 1)
        check("cn node hidden & global node shown when global selected", not page.locator("#sc-cn-node").is_visible() and page.locator("#sc-global-node").is_visible())
        page.click('.sc-seg-btn[data-region="cn"]')
        page.click("#sc-start")
        check("start button disabled while running", page.locator("#sc-start").is_disabled())
        page.wait_for_timeout(800)
        page.screenshot(path=os.path.join(SHOTS, "02_running.png"), full_page=True)
        # wait for the simulated run to finish (~24 ticks x 420ms = 10s)
        page.wait_for_function("() => !document.querySelector('#sc-start').disabled", timeout=20000)
        check("speed test completes", not page.locator("#sc-start").is_disabled())
        # download value lives in the gauge's SVG <text> node
        gauge_text = (page.locator('[data-gauge="main"] svg text').first.text_content() or "").strip()
        check("download metric populated", gauge_text not in ("", "--"), f"gauge={gauge_text}")
        ip_txt = (page.locator("#sc-ip-chip").text_content() or "").strip()
        check("connected IP shown after test", "连接 IP：" in ip_txt, ip_txt)
        # unit toggle Mbps -> MB/s -> Mbps
        page.click("#sc-unit-toggle")
        time.sleep(0.2)
        mbs_text = (page.locator('[data-gauge="main"] svg text').first.text_content() or "").strip()
        check("unit toggle converts to MB/s", mbs_text != gauge_text and "MB/s" in page.locator(".sc-quad .sc-cell.dl small").text_content(), f"{gauge_text}->{mbs_text}")
        page.click("#sc-unit-toggle")
        time.sleep(0.2)

        # ---- Embedded Latency probe & waiting animation ----
        page.click("#sc-ping-all")
        time.sleep(0.15)
        check("latency probing waiting animation active", page.locator(".sc-ping-row.probing").count() >= 1 and page.locator(".sc-dots").count() >= 1 and page.locator("#sc-ping-all .sc-spin").count() == 1)
        page.wait_for_function("() => !document.querySelector('#sc-ping-all').disabled", timeout=8000)
        check("latency probe completes", page.locator(".sc-ping-row.probing").count() == 0)

        # ---- Single-site click-to-probe (surgical: only 1 row changes, ping-all button text untouched) ----
        page.locator(".sc-ping-row").first.click()
        time.sleep(0.15)
        check("single-site click probes only 1 row", page.locator(".sc-ping-row.probing").count() == 1 and "全部探测" in page.locator("#sc-ping-all").inner_text())
        page.wait_for_function("() => !document.querySelector('#sc-ping-all').disabled", timeout=8000)
        check("single-site probe completes", page.locator(".sc-ping-row.probing").count() == 0)

        # ---- History tab ----
        page.locator(".sc-tab").nth(1).click()
        time.sleep(0.4)
        rows = page.locator(".sc-table tbody tr").count()
        check("history rows present", rows > 0, f"rows={rows}")
        check("history auto appended after test", rows >= 15, f"rows={rows}")
        check("history trend chart rendered", page.locator(".sc-trend-svg polyline").count() >= 1)
        box = page.locator(".sc-trend-svg").bounding_box()
        if box:
            page.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
            time.sleep(0.1)
        check("history trend hover tooltip works", page.locator(".sc-trend-tip").is_visible())
        check("history stats cards present", page.locator(".sc-hist-summary .sc-summary-item").count() == 4)
        check("range switcher has 4 options", page.locator(".sc-range-btn").count() == 4)
        page.locator(".sc-table-toolbar .sc-seg").nth(1).click()
        time.sleep(0.2)
        cn_rows = page.locator(".sc-table tbody tr").count()
        page.locator(".sc-table-toolbar .sc-seg").nth(0).click()
        time.sleep(0.2)
        check("history region filter works", cn_rows <= rows)
        # filter to 24h then back to all
        page.locator(".sc-range-btn").first.click()
        time.sleep(0.2)
        check("range filter active state", page.locator(".sc-range-btn.active").count() == 1)
        page.locator(".sc-range-btn").last.click()
        time.sleep(0.2)
        page.screenshot(path=os.path.join(SHOTS, "04_history.png"), full_page=True)
        # export buttons should exist (don't actually download in headless)
        check("export buttons present", page.get_by_text("导出 CSV").count() == 1 and page.get_by_text("导出 JSON").count() == 1)
        # CSV export uses BOM + RFC4180 quoting (inspect the blob text via a hook)
        csv_ok = page.evaluate("""() => {
            var orig = URL.createObjectURL;
            var seen = null;
            URL.createObjectURL = function(blob){ if (blob.type.indexOf('text/csv')>=0) seen = blob; return orig.apply(this, arguments); };
            document.querySelectorAll('button').forEach(function(b){ if(b.textContent==='导出 CSV') b.click(); });
            URL.createObjectURL = orig;
            if (!seen) return false;
            return seen.size > 0; // blob created; BOM verified in edge test via FileReader
        }""")
        check("CSV export produces blob", csv_ok)

        # ---- Settings tab ----
        page.locator(".sc-tab").nth(2).click()
        time.sleep(0.4)
        check("visual target editor rows present", page.locator(".sc-target-row").count() >= 12)
        check("check-update button present in settings", page.locator("#sc-check-update").count() == 1)
        before_rows = page.locator(".sc-target-row").count()
        page.locator(".sc-preset-chip").first.click()
        time.sleep(0.2)
        check("preset quick-add works", page.locator(".sc-target-row").count() == before_rows + 1)
        check("settings fields present", page.locator("textarea").count() == 1)
        check("schedule select present", page.locator("select").count() >= 2)
        page.screenshot(path=os.path.join(SHOTS, "05_settings.png"), full_page=True)
        # save settings -> toast with icon & progress bar
        page.get_by_text("保存设置", exact=True).click()
        time.sleep(0.4)
        toast = page.locator(".sc-toast.show")
        check("save shows toast with icon and bar", toast.count() == 1 and page.locator(".sc-toast-ico").count() == 1 and page.locator(".sc-toast-bar").count() == 1, toast.inner_text() if toast.count() else "")

        # ---- Overview: baseline attainment ----
        page.locator(".sc-tab").nth(0).click()
        time.sleep(0.3)
        baseline = (page.locator("#sc-baseline-cn").text_content() or "").strip()
        check("baseline attainment shown", "达标率" in baseline, baseline)

        # ---- Theme toggle (auto -> light -> dark) ----
        start_theme = page.locator(".sc-app").get_attribute("data-theme")
        check("default theme is auto (no forced attr)", start_theme is None, str(start_theme))
        page.locator("#sc-theme-btn").click()  # auto -> light
        page.locator("#sc-theme-btn").click()  # light -> dark
        time.sleep(0.3)
        theme = page.locator(".sc-app").get_attribute("data-theme")
        check("theme toggles to dark", theme == "dark", str(theme))
        page.screenshot(path=os.path.join(SHOTS, "06_dark.png"), full_page=True)

        # ---- Responsive ----
        page.set_viewport_size({"width": 390, "height": 844})
        time.sleep(0.3)
        w = page.evaluate("document.documentElement.scrollWidth")
        check("no horizontal overflow on mobile", w <= 400, f"scrollWidth={w}")
        page.screenshot(path=os.path.join(SHOTS, "07_mobile.png"), full_page=True)

        browser.close()

    # ---- Report ----
    print("\n=== CONSOLE/PAGE ERRORS ===")
    if errors:
        for e in errors:
            print("  ", e)
    else:
        print("  none")

    failed = [r for r in results if r[0] == "FAIL"]
    print(f"\n=== SUMMARY: {len(results)-len(failed)}/{len(results)} passed, {len(failed)} failed, {len(errors)} JS errors ===")
    sys.exit(1 if failed or errors else 0)


if __name__ == "__main__":
    main()
