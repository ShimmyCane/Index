import asyncio, os
from playwright.async_api import async_playwright
here = os.path.dirname(os.path.abspath(__file__))
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox','--allow-file-access-from-files'])
        pg = await b.new_page()
        await pg.goto('file://' + os.path.join(here, 'cards.html'))
        await pg.evaluate('document.fonts.ready')
        await pg.pdf(path=os.path.join(here, 'template_c_sample.pdf'), format='Letter', print_background=True, prefer_css_page_size=True)
        await b.close()
asyncio.run(main())
