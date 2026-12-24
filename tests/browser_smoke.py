"""Check the actual release in Chromium at a project route."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os
import shutil
import tempfile
import threading
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check(page, url, out):
    page.set_default_timeout(5000)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(url)
    page.locator('#rivals').wait_for()
    for view, w, h in [('desktop', 1330, 960), ('mobile', 390, 844)]:
        page.set_viewport_size({'width': w, 'height': h})
        page.goto(url)
        page.reload()
        page.locator('#rivals').wait_for()
        rivals = page.locator('.rival')
        assert rivals.count() == 2
        assert rivals.last.bounding_box()['y'] < h
        assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
        page.screenshot(path=out / (view + '-challenge.png'))
        rivals.last.press('Enter')
        assert page.locator('.pairAmount').all_inner_texts() == ['33%', '67%']
        assert '34 percentage points' in page.locator('#verdict').inner_text()
        assert page.locator('#points').inner_text() == '1/1 correct'
        assert page.url.endswith('&vs=tv&view=compare')
        assert page.locator('.pairRow').count() == 7
        rivals.last.click()
        assert '21664' in page.locator('#record').inner_text()
        assert page.locator('#evidence').get_attribute('open') is not None
        page.locator('#matchMode').click()
        page.locator('#custom').click()
        page.locator('#byAction').click()
        assert page.locator('.pairRow').count() == 10
        assert page.url.endswith('&by=action')
        page.reload()
        page.locator('#profile').wait_for()
        with page.expect_download() as download:
            page.locator('#pairDownload').click()
        exported = Path(download.value.path()).read_text()
        assert len(exported.splitlines()) == 21 and '21684' in exported and '21664' in exported
        page.locator('#pairAction').select_option('sold')
        page.locator('#first').select_option('cfl')
        assert '—' in page.locator('#pairSummary').inner_text()
        assert page.locator('#challengeLink').is_hidden()
        page.locator('#nearby').click()
        assert page.locator('#nearby').is_hidden()
        page.locator('#again').click()
        assert page.locator('#profile').is_hidden()
        assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
        page.goto(url + '#device=phones&action=kept&year=2023&place=1')
        page.locator('#big').wait_for()
        assert page.locator('#big').inner_text() == '37%'
        assert page.locator('#matrix .lit').count() == 37
        assert page.locator('#big').bounding_box()['y'] < h
        assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
        page.evaluate('document.getAnimations().forEach(a => a.finish())')
        page.evaluate('window.scrollTo(0, 0)')
        page.screenshot(path=out / (view + '.png'))
        page.locator('#action').select_option('depot')
        assert page.locator('#big').inner_text() == '33%'
        page.locator('#big').click()
        assert '21684' in page.locator('#record').inner_text()
        page.locator('#devices button').nth(1).click()
        assert page.locator('#big').inner_text() == '64%'
        assert 'device=computers' in page.url
        page.locator('[data-field=year]').click()
        assert page.locator('.bar').count() == 7
        page.locator('[data-field=place]').click()
        page.locator('#search').fill('montreal')
        assert page.locator('.bar').count() == 1
        page.locator('.bar').click()
        assert 'Montréal' in page.locator('#context').text_content()
        assert page.locator('#evidence').get_attribute('open') is not None
        page.locator('#play').click()
        for index in range(5):
            assert page.locator('#answer').is_hidden()
            page.locator('#guess').press('ArrowRight')
            assert page.locator('#guessValue').inner_text() == '51%'
            page.locator('#reveal').click()
            assert '51%' in page.locator('#feedback').inner_text()
            assert 'row' in page.locator('#citation').inner_text()
            if index != 4:
                page.locator('#next').click()
            else:
                assert '/500' in page.locator('#feedback').inner_text()
        page.locator('#play').click()
        page.locator('[data-field=device]').click()
        page.locator('#action').select_option('had')
        assert 'all households' in page.locator('#basis').inner_text()
        page.locator('#search').fill('phone')
        with page.expect_download() as download:
            page.locator('#download').click()
        assert 'Montréal' in Path(download.value.path()).read_text()
    assert not errors, errors


def main():
    screenshots = ROOT / 'browser-checks'
    screenshots.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as temporary:
        shutil.copytree(ROOT / 'dist', Path(temporary) / 'junkdrawer')
        server = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=temporary))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
                page = browser.new_page(reduced_motion='reduce')
                check(page, f'http://127.0.0.1:{server.server_port}/junkdrawer/', screenshots)
                browser.close()
        finally:
            server.shutdown()
            server.server_close()


if __name__ == '__main__':
    main()
